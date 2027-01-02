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
  (0, None, "덩치 고블린이 나타났다", "goblin goblin brawler"),
  (1, 8, "샛길의 고블린", "goblin brawler"),
  (1, 2, "숨어 있던 고블린", "goblin goblin"),
  (2, 8, "마당의 고블린", "goblin goblin brawler"),
  (2, None, "대장 고블린 등장", "goblin brawler boss")],
 "bamboo": [
  (0, None, "원숭이가 나타났다", "goblin monkey monkey"),
  (0, None, "원숭이 무리", "monkey monkey monkey brawler"),
  (1, 9, "대숲의 늑대", "wolf wolf"),
  (1, 5, "늑대 무리", "wolf wolf alphaWolf"),
  (2, 8, "비탈의 원숭이", "monkey monkey brawler"),
  (2, None, "대장 고블린 등장", "brawler monkey boss")],
 "river": [
  (0, None, "물소가 나타났다", "buffalo goblin monkey"),
  (0, None, "물소 떼", "buffalo buffalo monkey"),
  (1, 8, "강 가운데 모래섬", "monkey monkey goblin"),
  (1, 2, "건너편의 물소", "buffalo monkey"),
  (2, 8, "다리 밑 트롤", "troll brawler monkey"),
  (2, None, "대장 고블린 등장", "buffalo brawler boss")],
 "market": [
  (0, None, "들개가 나타났다", "dog dog goblin goblin"),
  (0, None, "들개 무리", "dog dog goblin monkey"),
  (1, 10, "수레 골목", "dog goblin goblin"),
  (1, 4, "골목의 오우거", "ogre dog"),
  (2, 8, "밤 골목의 해골 궁수", "dog skelArcher goblin goblin goblin"),
  (2, None, "대장 고블린 둘", "dog monkey boss boss")],
 "paddy": [
  (0, None, "개구리가 나타났다", "frog frog goblin goblin dog"),
  (0, None, "개구리 합창", "frog frog frog monkey monkey"),
  (1, 8, "물꼬를 지키는 개구리", "frog frog monkey"),
  (1, 2, "들개의 매복", "dog dog"),
  (2, 8, "논두렁의 대장", "boss frog frog dog monkey"),
  (2, None, "논을 가로지르는 오우거", "ogre boss frog frog dog")],
 "fort": [
  (0, None, "요새 경비", "goblin goblin goblin dog dog frog"),
  (0, None, "해골 부대", "skelWarrior skelWarrior skelArcher frog"),
  (1, 6, "성벽의 궁수", "skelArcher skelArcher"),
  (2, 8, "대장들", "boss boss dog frog"),
  (2, None, "고블린 왕", "king goblin goblin")],
}
W["sapa"] = [
  (0, None, "산염소가 나타났다", "goat goblin monkey monkey"),
  (0, None, "산염소 떼", "goat goat wolf wolf"),
  (1, 10, "안개 속의 그림자", "wolf monkey"),
  (1, 5, "안개 속의 산염소", "goat monkey"),
  (2, 8, "고갯마루의 짐승들", "goat goat alphaWolf wolf"),
  (2, None, "대장 고블린과 산염소", "goat goat boss boss")]
W["cave"] = [
  (0, None, "동굴 박쥐", "bat bat goblin goblin"),
  (0, None, "어둠 속의 해골", "skelWarrior bat skelArcher"),
  (1, 6, "나루터의 박쥐", "bat goblin"),
  (2, 8, "해골 부대", "skelWarrior skelWarrior skelArcher goblin"),
  (2, None, "동굴의 대장", "boss bat skelArcher"),
  (2, None, "종유석 아래 트롤 둘", "troll troll boss bat")]
W["bay"] = [
  (0, None, "집게 게", "crab crab monkey"),
  (0, None, "게 떼", "crab crab crab frog"),
  (1, 8, "모래톱의 게", "crab frog"),
  (1, 3, "섬의 매복", "crab bat"),
  (2, 7, "섬의 대장", "boss crab crab frog"),
  (2, None, "섬의 오우거와 게", "ogre boss crab crab")]
W["nest"] = [
  (0, None, "성문의 해골 경비", "skelWarrior skelWarrior skelArcher bat"),
  (0, None, "용을 섬기는 짐승들", "goat goat alphaWolf wolf"),
  (1, 11, "회랑의 박쥐", "bat bat skelArcher"),
  (1, 4, "회랑의 해골", "skelWarrior bat"),
  (2, 7, "용이 깨어났다", "dragon")]
NEW = [
 dict(id="sapa", name="사파 안개 고개", map="sapa-07", topics=["안부"], power=6.0, damage=2.6, phrases=True),
 dict(id="cave", name="짱안 동굴 뱃길", map="cave-08", topics=["길 묻기"], power=7.6, damage=3.0, phrases=True),
 dict(id="bay", name="하롱베이", map="bay-09", topics=["주문"], power=8.4, damage=3.2, phrases=True)]
# 스테이지 배율 (stage-design.md 4절의 톱니: 6에서 높고 7에서 낮아졌다가 다시)
POWER = dict(meadow=(1, 1, 1), bamboo=(1.7, 1.2, 1.4), river=(2.7, 1.55, 1.4), market=(4.0, 3.0, 1.5), paddy=(5.0, 3.4, 1.5), fort=(6.2, 4.2, 1.5), sapa=(6.0, 7.6, 1.6), cave=(7.6, 6.9, 1.6), bay=(8.4, 6.8, 1.6), nest=(9.0, 8.2, 1.6))
# 본편 피해만 올릴 때 심화·이번 주의 대장은 그대로 두려고 따로 적는 기준 피해 (결정 #58)
REF_DAMAGE = dict(market=2.0, paddy=2.4, fort=2.9, sapa=4.8, cave=5.0, bay=5.0, nest=4.8)
# 성조 구별 문제를 따로 내는 비율
TONE = dict(market=0.1, paddy=0.2, fort=0.15)
have = {s["id"] for s in stages}
nest = next(s for s in stages if s["id"] == "nest")
stages = [s for s in stages if s["id"] != "nest"] + [dict(n, waves=[]) for n in NEW if n["id"] not in have] + [nest]
nest.update(map="citadel-10", topics=["안부", "길 묻기", "주문"], phrases=True)
for s in stages:
    s["power"], s["damage"], s["hp"] = POWER[s["id"]]
    if s["id"] in REF_DAMAGE: s["refDamage"] = REF_DAMAGE[s["id"]]
    if s["id"] in ("market", "paddy", "fort"): s["related"] = True
    if s["id"] in TONE: s["tone"] = TONE[s["id"]]
for s in stages:
    if s["id"] in ("meadow", "bamboo", "river"): s["pieces"] = True  # 말 조각 줍기
for st in stages:
    if st["id"] not in W: continue
    zones = json.load(open(os.path.join(D, "maps", st["map"] + ".json"), encoding="utf8"))["zones"]
    tops = [max(z["minR"], 1) for z in zones]
    st["waves"] = [{"label": l, "enemies": e.split(), "zone": z, **({"at": tops[z] + at} if at is not None else {})} for z, at, l, e in W[st["id"]]]
json.dump(stages, open(P, "w", encoding="utf8", newline="\n"), ensure_ascii=False, indent=2)
