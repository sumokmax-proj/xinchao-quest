"""스테이지의 웨이브에 구역(zone)과 매복 줄(at)을 넣는다. 맵의 구역 안 줄 번호로 적으면 맵 전체 줄로 바꿔 준다.
   python scripts/maps/stages.py   (build.py를 먼저)"""
import json, os
D = os.path.join(os.path.dirname(__file__), "..", "..", "src", "data")
P = os.path.join(D, "stages.json")
stages = json.load(open(P, encoding="utf8"))
# (구역, 구역 안 줄 또는 None, 이름, 몬스터들)
W = {
 "meadow": [
  (0, None, "고블린 3마리", "goblin goblin goblin"),
  (0, None, "고블린 4마리", "goblin goblin goblin goblin"),
  (1, 8, "샛길의 고블린", "goblin goblin goblin"),
  (1, 2, "숨어 있던 고블린", "goblin goblin"),
  (2, 8, "마당의 고블린", "goblin goblin goblin goblin"),
  (2, None, "대장 고블린 등장", "goblin goblin boss")],
 "bamboo": [
  (0, None, "원숭이가 나타났다", "goblin goblin monkey monkey"),
  (0, None, "원숭이 무리", "monkey monkey monkey goblin goblin"),
  (1, 9, "대숲의 늑대", "wolf wolf"),
  (1, 5, "늑대 무리", "wolf wolf alphaWolf"),
  (2, 8, "비탈의 원숭이", "monkey monkey monkey goblin"),
  (2, None, "대장 고블린 등장", "goblin monkey monkey boss")],
 "river": [
  (0, None, "물소가 나타났다", "buffalo goblin goblin monkey"),
  (0, None, "물소 떼", "buffalo buffalo monkey monkey"),
  (1, 8, "강 가운데 모래섬", "monkey monkey goblin"),
  (1, 2, "건너편의 물소", "buffalo monkey"),
  (2, 8, "다리 밑 트롤", "troll goblin monkey monkey"),
  (2, None, "대장 고블린 등장", "buffalo buffalo monkey boss")],
 "market": [
  (0, None, "들개가 나타났다", "dog dog goblin goblin"),
  (0, None, "들개 무리", "dog dog dog monkey"),
  (1, 10, "수레 골목", "dog goblin goblin"),
  (1, 4, "골목의 오우거", "ogre dog"),
  (2, 8, "밤 골목의 해골 궁수", "dog dog skelArcher goblin goblin"),
  (2, None, "대장 고블린 둘", "dog dog monkey boss boss")],
 "paddy": [
  (0, None, "개구리가 나타났다", "frog frog goblin goblin dog"),
  (0, None, "개구리 합창", "frog frog frog monkey monkey"),
  (1, 8, "물꼬를 지키는 개구리", "frog frog monkey"),
  (1, 2, "들개의 매복", "dog dog"),
  (2, 8, "논을 가로지르는 오우거", "ogre frog frog dog"),
  (2, None, "대장 고블린 둘", "frog frog dog monkey boss boss")],
 "fort": [
  (0, None, "요새 경비", "goblin goblin goblin dog dog frog"),
  (0, None, "해골 부대", "skelWarrior skelWarrior skelArcher frog"),
  (1, 6, "성벽의 궁수", "skelArcher skelArcher"),
  (2, 8, "대장들", "boss boss dog frog"),
  (2, None, "고블린 왕", "king goblin goblin")],
}
for st in stages:
    if st["id"] not in W: continue
    zones = json.load(open(os.path.join(D, "maps", st["map"] + ".json"), encoding="utf8"))["zones"]
    tops = [max(z["minR"], 1) for z in zones]
    st["waves"] = [{"label": l, "enemies": e.split(), "zone": z, **({"at": tops[z] + at} if at is not None else {})} for z, at, l, e in W[st["id"]]]
json.dump(stages, open(P, "w", encoding="utf8", newline="\n"), ensure_ascii=False, indent=2)
