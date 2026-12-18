"""Shared scenes on a community server: who may see what, and when.

The community server keeps what people choose to share from their phones (scenes told by speakers, and
Teach sessions) and hands each phone back only what its person may see. Rules come from people.json, which
the community's steward writes; nothing here decides them.

people.json
  {
    "people": { "<code given to one person>": { "name": "Ruth", "roles": ["speaker"] } },
    "access": {                          # the access levels in the language pack's charter, and who may see each
      "public": ["*"],                   # "*" = anyone with a code
      "community": ["member", "speaker", "steward"],
      "family:Smith": ["family:Smith", "steward"],
      "restricted": ["steward"]
    },
    "push": ["member", "speaker", "steward"],   # who may share from a phone
    "withdraw": ["steward"]                    # who may remove anything; a speaker may always remove their own
  }

An item whose access level is not listed is shown to stewards only: unknown means closed.
An item with a season, e.g. {"from": 11, "to": 2}, is shown only in those months (November to February),
except to stewards. Withdrawing deletes the item and its audio; the log keeps that it happened, not what it was.
"""
from __future__ import annotations

import base64
import datetime as dt
import json
import os
import re
import threading

SAFE = re.compile(r"^[A-Za-z0-9_.:-]{1,120}$")
_lock = threading.Lock()


class Community:
    def __init__(self, data_dir: str, people_file: str):
        self.dir = data_dir
        self.people_file = people_file
        os.makedirs(os.path.join(data_dir, "items"), exist_ok=True)
        os.makedirs(os.path.join(data_dir, "audio"), exist_ok=True)

    # ---------- rules ----------
    def rules(self) -> dict:
        with open(self.people_file, encoding="utf-8") as f:
            return json.load(f)

    def who(self, code: str | None) -> dict | None:
        if not code:
            return None
        p = self.rules().get("people", {}).get(code)
        return {"code": code, "name": p.get("name", ""), "roles": list(p.get("roles", []))} if p else None

    def may_see(self, person: dict, item: dict, month: int) -> bool:
        roles = set(person["roles"])
        if "steward" in roles:
            return True
        allowed = self.rules().get("access", {}).get(item.get("access") or "", [])
        if "*" not in allowed and not roles.intersection(allowed):
            return False
        s = item.get("season")
        if s and s.get("from") and s.get("to"):
            a, b = int(s["from"]), int(s["to"])
            if not (a <= month <= b if a <= b else month >= a or month <= b):
                return False
        return True

    def may_push(self, person: dict) -> bool:
        return bool(set(person["roles"]).intersection(self.rules().get("push", ["member", "speaker", "steward"])))

    def may_withdraw(self, person: dict, item: dict) -> bool:
        return item.get("shared_by") == person["code"] or bool(set(person["roles"]).intersection(self.rules().get("withdraw", ["steward"])))

    # ---------- storage ----------
    def _item_path(self, lang: str, item_id: str) -> str:
        if not (SAFE.match(lang) and SAFE.match(item_id)):
            raise ValueError("bad id")
        return os.path.join(self.dir, "items", lang, f"{item_id}.json")

    def _audio_path(self, audio_id: str) -> str:
        if not SAFE.match(audio_id):
            raise ValueError("bad id")
        return os.path.join(self.dir, "audio", audio_id)

    def _log(self, person: dict, action: str, lang: str, item_id: str):
        with open(os.path.join(self.dir, "log.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps({"at": dt.datetime.now().isoformat(timespec="seconds"), "who": person["name"] or person["code"][:4],
                                "action": action, "lang": lang, "id": item_id}) + "\n")

    def push(self, person: dict, payload: dict) -> dict:
        if not self.may_push(person):
            raise PermissionError("This code may not share.")
        saved = 0
        for it in payload.get("items", []):
            lang, item_id = it["lang"], it["id"]
            path = self._item_path(lang, item_id)
            with _lock:
                old = None
                if os.path.exists(path):
                    with open(path, encoding="utf-8") as f:
                        old = json.load(f)
                    if old.get("shared_by") != person["code"] and "steward" not in person["roles"]:
                        continue   # someone else's item: only its sharer or a steward may replace it
                    if (old.get("updated") or "") >= (it.get("updated") or ""):
                        continue
                for aid, a in (it.get("audio") or {}).items():
                    with open(self._audio_path(aid), "wb") as f:
                        f.write(base64.b64decode(a["b64"]))
                    with open(self._audio_path(aid) + ".mime", "w") as f:
                        f.write(a.get("mime", "audio/webm"))
                rec = {k: v for k, v in it.items() if k != "audio"}
                rec["audio_ids"] = sorted((it.get("audio") or {}).keys() | set((old or {}).get("audio_ids", [])))
                rec["shared_by"] = (old or {}).get("shared_by") or person["code"]
                rec["shared_by_name"] = (old or {}).get("shared_by_name") or person["name"]
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w", encoding="utf-8") as f:
                    json.dump(rec, f, ensure_ascii=False)
                self._log(person, "share", lang, item_id)
                saved += 1
        return {"saved": saved}

    def pull(self, person: dict, lang: str, month: int | None = None) -> dict:
        month = month or dt.date.today().month
        out = []
        folder = os.path.join(self.dir, "items", lang)
        if SAFE.match(lang) and os.path.isdir(folder):
            for name in sorted(os.listdir(folder)):
                with open(os.path.join(folder, name), encoding="utf-8") as f:
                    it = json.load(f)
                if self.may_see(person, it, month):
                    it = dict(it); it["mine"] = it.get("shared_by") == person["code"]; it.pop("shared_by", None)
                    out.append(it)
        return {"items": out, "you": {"name": person["name"], "roles": person["roles"]}}

    def audio(self, person: dict, lang: str, audio_id: str, month: int | None = None) -> tuple[bytes, str] | None:
        month = month or dt.date.today().month
        folder = os.path.join(self.dir, "items", lang)
        if not (SAFE.match(lang) and os.path.isdir(folder)):
            return None
        for name in os.listdir(folder):   # audio is visible only through an item the person may see
            with open(os.path.join(folder, name), encoding="utf-8") as f:
                it = json.load(f)
            if audio_id in it.get("audio_ids", []) and self.may_see(person, it, month):
                p = self._audio_path(audio_id)
                if not os.path.exists(p):
                    return None
                mime = open(p + ".mime").read() if os.path.exists(p + ".mime") else "application/octet-stream"
                return open(p, "rb").read(), mime
        return None

    def withdraw(self, person: dict, lang: str, item_id: str) -> bool:
        path = self._item_path(lang, item_id)
        with _lock:
            if not os.path.exists(path):
                return False
            with open(path, encoding="utf-8") as f:
                it = json.load(f)
            if not self.may_withdraw(person, it):
                raise PermissionError("Only the person who shared this, or a steward, may withdraw it.")
            for aid in it.get("audio_ids", []):
                for p in (self._audio_path(aid), self._audio_path(aid) + ".mime"):
                    if os.path.exists(p):
                        os.remove(p)
            os.remove(path)
            self._log(person, "withdraw", lang, item_id)
        return True
