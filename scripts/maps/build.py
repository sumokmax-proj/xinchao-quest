"""구역 그림(위 → 아래)을 이어 붙여 src/data/maps/*.json을 만든다.
   python scripts/maps/build.py            맵을 고칠 때는 여기 그림을 고치고 다시 돌린다.
   구역은 위에서부터(마지막 구역 먼저) 적는다. 글자 뜻은 src/world/devices.ts"""
import json, os
LEGEND = {".": "걸을 수 있음", "T": "나무", "R": "바위", "B": "덤불", "W": "물", "S": "시장 좌판", "P": "논", "X": "돌벽", "F": "화로",
          "=": "구역 문", "o": "항아리", "b": "대나무", "C": "보물상자", "L": "레버·물꼬", "i": "등불", "w": "물 댄 길", "g": "쇠창살",
          "1": "가시 1박", "2": "가시 2박", "3": "가시 3박", "t": "모래톱", "r": "강"}
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "src", "data", "maps")

def build(file, name, theme, zones, lanes=(), rivers=()):
    """zones: 위 구역부터 {rows, spawn:(첫 줄, 끝 줄; 구역 안에서), fog, rocks}. lanes·rivers의 줄 번호는 (구역 번호, 구역 안 줄)"""
    edge = zones[0].get("edge", "T")
    rows, defs, tops = [edge * 11], [], []
    for z in zones:
        zr = z["rows"].split()
        for x in zr: assert len(x) == 11, (file, x)
        top = len(rows); tops.append(top)
        a, b = z.get("spawn", (0, len(zr) * 2 // 3))
        d = {"minR": top, "maxR": top + len(zr) - 1, "spawn": {"minC": 1, "maxC": 9, "minR": top + a, "maxR": top + b}}
        for k in ("fog", "rocks"):
            if k in z: d[k] = z[k]
        defs.append(d); rows += zr
    rows.append(edge * 11)
    defs[0]["minR"] = 0; defs[-1]["maxR"] = len(rows) - 1
    n = len(zones)
    row = lambda zr: tops[n - 1 - zr[0]] + zr[1]   # 구역 번호는 0이 맨 아래
    data = {"name": name, "legend": {k: v for k, v in LEGEND.items() if any(k in r for r in rows)}, "theme": theme, "rows": rows,
            "start": {"c": 5, "r": len(rows) - 2}, "spawnArea": defs[-1]["spawn"], "zones": defs[::-1]}
    if lanes: data["lanes"] = [{"from": {"c": l["c0"], "r": row(l["r0"])}, "to": {"c": l["c1"], "r": row(l["r1"])}, "every": l["every"], "offset": l["offset"], "kind": l["kind"]} for l in lanes]
    if rivers: data["rivers"] = [{**{k: v for k, v in x.items() if k != "at"}, "r": row(x["at"])} for x in rivers]
    with open(os.path.join(OUT, file + ".json"), "w", encoding="utf8", newline="\n") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    print(file, len(rows), [(d["minR"], d["maxR"]) for d in data["zones"]])

def across(z, r, every, offset, left=False, kind="cart"):
    return dict(c0=9 if left else 1, c1=1 if left else 9, r0=(z, r), r1=(z, r), every=every, offset=offset, kind=kind)
def down(z, c, r0, r1, every, offset, kind="log"):
    return dict(c0=c, c1=c, r0=(z, r0), r1=(z, r1), every=every, offset=offset, kind=kind)

# 1. 마을 앞 풀밭: 항아리 → 첫 상자 → 대장 마당
build("field-01", "마을 앞 풀밭", "meadow", [
  dict(rows="""
T.........T
T..R...R..T
T.........T
T.........T
TR.......RT
T.........T
T.........T
T..R...R..T
T.........T
To.......oT
Too.....ooT""", spawn=(0, 6)),
  dict(rows="""
TTTToooTTTT
T.........T
T.B.....B.T
T....T....T
T....T....T
TTT..T..TTT
TCo..T....T
TTT..T..B.T
T....T....T
T.B.......T
T....R....T
TTTT...TTTT""", spawn=(1, 7)),
  dict(rows="""
TTTT===TTTT
T.........T
T..B....R.T
T.........T
T.........T
T.R....B..T
T.........T
T.........T
T..B...R..T
T.........T
T....o....T
T.........T
T.........T""", spawn=(1, 7)),
])

# 끝없는 사냥터: 크기가 같은 한 구역짜리 마당들. 3웨이브마다 다음 것으로 (core/Endless.ts). 크기를 바꾸면 안 됨
build("hunt-meadow", "끝없는 사냥터 · 풀밭", "meadow", [dict(edge="T", rows="""
T.........T
T.o.....o.T
T..R...R..T
T.........T
T.........T
T....B....T
T.........T
T.........T
T..R...R..T
T.o.....o.T
T.........T
T.........T""", spawn=(0, 8))])
build("hunt-bamboo", "끝없는 사냥터 · 대나무 숲", "bamboo", [dict(edge="T", rows="""
T.........T
T.bb...bb.T
T.b.....b.T
T....b....T
T...bbb...T
T.........T
T.........T
T.b.....b.T
T.bb...bb.T
T....b....T
T.........T
T.........T""", spawn=(0, 8))])
build("hunt-paddy", "끝없는 사냥터 · 논두렁", "paddy", [dict(edge="T", rows="""
T.........T
T.PP...PP.T
T.PP...PP.T
T.........T
T....o....T
T.PP...PP.T
T.PP...PP.T
T.........T
T....o....T
T.PP...PP.T
T.........T
T.........T""", spawn=(0, 8))])
build("hunt-sapa", "끝없는 사냥터 · 안개 고개", "sapa", [dict(edge="T", fog=4, rows="""
T.........T
T..T...T..T
T.........T
T....T....T
T.T.....T.T
T.........T
T..R.i.R..T
T.........T
T.T.....T.T
T....o....T
T.........T
T.........T""", spawn=(0, 8))])
build("hunt-cave", "끝없는 사냥터 · 동굴", "cave", [dict(edge="X", rocks={"every": 7, "density": 0.15}, rows="""
X.........X
X.........X
X.XX...XX.X
X.........X
X....X....X
X.........X
X.........X
X....X....X
X.........X
X.XX...XX.X
X.........X
X.........X""", spawn=(0, 8))])
build("hunt-bay", "끝없는 사냥터 · 바닷가", "bay", [dict(edge="T", rows="""
T.........T
T.W.....W.T
T.ttt.ttt.T
T.ttt.ttt.T
T.........T
T....R....T
T.........T
T.ttt.ttt.T
T.ttt.ttt.T
T.W.....W.T
T.........T
T.........T""", spawn=(0, 8))])
build("hunt-nest", "끝없는 사냥터 · 용의 둥지", "nest", [dict(edge="X", rows="""
X.........X
X.F.....F.X
X...1.1...X
X..2...2..X
X.3.....3.X
X....F....X
X.3.....3.X
X..2...2..X
X...1.1...X
X.F.....F.X
X.........X
X.........X""", spawn=(0, 8))])

# 2. 대나무 숲길: 베어서 길 내기, 늑대 매복, 구르는 통나무
build("bamboo-02", "대나무 숲길", "bamboo", [
  dict(rows="""
T.........T
T.........T
T..B...B..T
T.........T
T.........T
T.B.....B.T
T.........T
T.........T
T..T...T..T
T.........T
T.........T
TTT.....TTT""", spawn=(0, 6)),
  dict(rows="""
TTTTTbTTTTT
T.........T
T.TT...TT.T
T.TCb.boT.T
T.TT...TT.T
T.........T
TTTbTTTbTTT
T...T.T...T
T.o.T.T.o.T
T...b.b...T
TTT.TTT.TTT
T....b....T
T.........T
TTTT...TTTT""", spawn=(1, 9)),
  dict(rows="""
TTTT===TTTT
T.........T
T.B..T..B.T
T.........T
TT..R...TTT
T.........T
T...TTT...T
T.........T
T.B.....o.T
T.........T
T.........T
T.........T""", spawn=(1, 7)),
], lanes=[down(2, 4, 0, 11, 6, 2), down(2, 6, 0, 11, 6, 5)])

# 3. 홍강 둑길: 통나무 타고 강 건너기, 다리 밑 트롤
build("river-03", "홍강 둑길", "river", [
  dict(rows="""
T.........T
T..R...B..T
T.........T
T.........T
TWW.....WWT
TWW.....WWT
T.........T
T.........T
T..B...R..T
T.........T
T.........T
TTTT...TTTT""", spawn=(0, 7)),
  dict(rows="""
TTTT...TTTT
T.........T
T.o..C..o.T
T.........T
TrrrrrrrrrT
TrrrrrrrrrT
T.........T
T..B...B..T
T.........T
TrrrrrrrrrT
T.........T
T.o.....o.T
TTTT...TTTT""", spawn=(6, 8)),
  dict(rows="""
TTTT===TTTT
T.........T
T.B....R..T
T.........T
T...R...B.T
T.........T
T.........T
T..B...R..T
T.........T
T.R....o..T
T.........T
T.........T""", spawn=(1, 7)),
], rivers=[dict(at=(1, 4), pattern="LLL..LL...", dir=-1), dict(at=(1, 5), pattern="LLL...LLL..", dir=1), dict(at=(1, 9), pattern="LLLL..", dir=1)])

# 4. 시장 골목: 오가는 수레, 숨은 상자, 수레로 유인
build("market-04", "시장 골목", "market", [
  dict(rows="""
T.........T
T.SS...SS.T
T.........T
T.........T
T.........T
T.SS...SS.T
T.........T
T.........T
T.........T
T.SS...SS.T
T.........T
TTTT...TTTT""", spawn=(0, 7)),
  dict(rows="""
TTTToooTTTT
T.........T
TSSS...SSST
T.........T
T.........T
TSS.SSS.SST
T.........T
TSSSS.SSS.T
TCo......oT
TSSSS.SSSST
T.........T
TSSS...SSST
T.........T
TTTT...TTTT""", spawn=(1, 8)),
  dict(rows="""
TTTT===TTTT
T.........T
T.SS...SS.T
T.........T
T....R....T
T.SS...SS.T
T.........T
T.........T
T.SS...SS.T
T.o.....o.T
T.........T
T.........T""", spawn=(1, 7)),
], lanes=[across(1, 10, 4.5, 1.5), across(1, 6, 5, 2, left=True), across(1, 3, 5, 1.5), across(1, 4, 5, 4, left=True), across(2, 3, 7, 2), across(2, 7, 7, 5.5, left=True)])

# 5. 논두렁 길: 물꼬를 내려 물을 뺌
build("paddy-05", "논두렁 길", "paddy", [
  dict(rows="""
T.........T
T.PP...PP.T
T.PP...PP.T
T.........T
T.........T
T....P....T
T.........T
T.........T
T.PP...PP.T
T.........T
T.........T
TTTT...TTTT""", spawn=(0, 7)),
  dict(rows="""
TTTTwwwTTTT
TPPPwwwPPPT
T.........T
T.PPP.PPP.T
TLPCPwPoPLT
T.PwPwPwP.T
T.........T
T.P.PPP.P.T
T.........T
TP.PP.PP.PT
T.........T
TTTT...TTTT""", spawn=(2, 8)),
  dict(rows="""
TTTT===TTTT
T.........T
T.PP.P.PP.T
T.PP.P.PP.T
T.........T
T.........T
T.PP...PP.T
T.PP.R.PP.T
T.........T
T.B..o..B.T
T.........T
T.........T""", spawn=(1, 7)),
])

# 7. 사파 안개 고개: 등불을 켜면 안개가 걷힘
build("sapa-07", "사파 안개 고개", "sapa", [
  dict(rows="""
T.........T
T.........T
T.R.....R.T
T.........T
T.........T
T...PPP...T
T.........T
T.........T
T.R.....R.T
T.........T
T.........T
TTTT...TTTT""", spawn=(0, 7)),
  dict(fog=2.6, rows="""
TTTTgggTTTT
T.........T
Ti.PPPPP..T
TPPP...P.iT
T...o.....T
T.PPPPP.PPT
T........CT
TPP.PPPPPPT
T.........T
T.PPPPP.P.T
Ti..o...P.T
TPPPPPP.P.T
T.........T
TTTT...TTTT""", spawn=(1, 9)),
  dict(rows="""
TTTT===TTTT
T.........T
TPPP...PPPT
T.........T
T.........T
T.PP...PP.T
T.........T
T.........T
TPPP...PPPT
T....o....T
T.........T
T.........T""", spawn=(1, 7)),
])

# 8. 짱안 동굴 뱃길: 떨어지는 종유석, 빠른 쪽배
build("cave-08", "짱안 동굴 뱃길", "cave", [
  dict(edge="X", rocks={"every": 4.2, "density": 0.3}, rows="""
X.........X
X.........X
X..R...R..X
X.........X
X.........X
X.........X
X.........X
X..R...R..X
X.........X
X.........X
X.........X
XXXX...XXXX""", spawn=(0, 7)),
  dict(rows="""
XXXX...XXXX
X.........X
XrrrrrrrrrX
X...XXX...X
X.o.XCX.o.X
X...o.o...X
X.........X
XrrrrrrrrrX
XrrrrrrrrrX
X.........X
X..R...R..X
X.........X
XXXX...XXXX""", spawn=(3, 6)),
  dict(rocks={"every": 6, "density": 0.18}, rows="""
XXXX===XXXX
X.........X
X.W.....W.X
X.W.....W.X
X.........X
X....R....X
X.........X
X.W.....W.X
X.W..o..W.X
X.........X
X.........X""", spawn=(1, 7)),
], rivers=[dict(at=(1, 2), pattern="BB..BB...", dir=1, step=0.6, kind="boat"), dict(at=(1, 7), pattern="BB..BB...", dir=-1, step=0.65, kind="boat"), dict(at=(1, 8), pattern="BBB..BB..", dir=1, step=0.7, kind="boat")])

# 9. 하롱베이: 모래톱이 밀물에 잠김
build("bay-09", "하롱베이", "bay", [
  dict(edge="W", rows="""
WWtttttttWW
WttttttttTW
Wtt.....ttW
Wtt.....ttW
Wt..R.R..tW
Wt.......tW
Wt.......tW
Wt..R.R..tW
Wtt.....ttW
Wtt.....ttW
WWW.....WWW
WWWW...WWWW""", spawn=(2, 9)),
  dict(rows="""
WWWWtttWWWW
WWWWtttWWWW
W...ttt...W
W.C.WWW.o.W
W...WWW...W
WtttWWWtttW
WtttWWWtttW
W.........W
W....T....W
WWttWWWttWW
WWttWWWttWW
W.........W
W..o......W
WWWW...WWWW""", spawn=(2, 12)),
  dict(rows="""
WWWW===WWWW
W.........W
W.R.....R.W
W.........W
Wtt.....ttW
Wtt.....ttW
W.........W
W..B...B..W
W.........W
W....o....W
W.........W""", spawn=(1, 7)),
])

# 10. 탕롱 성채: 배운 장치가 모두. 마지막은 용의 방
build("citadel-10", "탕롱 성채", "nest", [
  dict(edge="X", rows="""
X.........X
X.F.....F.X
X.........X
X.........X
X.........X
X.........X
X.........X
X.........X
X.F.....F.X
X.........X
X.........X
XXX.....XXX""", spawn=(0, 6)),
  dict(rocks={"every": 7, "density": 0.15}, rows="""
XXXXgggXXXX
X.........X
X333333333X
X222222222X
X.........X
XL.XX.XX.LX
XXXXo.oXXXX
X.........X
X.X1X.X1X.X
XCX1X.X1X.X
XoX.X.X.X.X
X.........X
X222222222X
X333333333X
X.........X
XXXX...XXXX""", spawn=(4, 11)),
  dict(rows="""
XXXX===XXXX
X.........X
X.F.....F.X
X.........X
X..X...X..X
X.........X
X...111...X
X.........X
X.R.....R.X
X....o....X
X.........X
X.........X""", spawn=(1, 7)),
])

# 6. 고블린 요새: 가시 박자, 성문 레버, 왕의 방
build("fort-06", "고블린 요새", "fort", [
  dict(edge="X", rows="""
X.........X
X.........X
X..F...F..X
X.........X
X.........X
X.........X
X.........X
X..X...X..X
X.........X
X.........X
XXXX...XXXX""", spawn=(0, 6)),
  dict(rows="""
XXXXgggXXXX
X...3.3...X
X.X.222.X.X
X.X.111.XCX
X.XXXXXXXoX
X.........X
XL..X.X...X
XXX.X.X.XXX
X333333333X
X.........X
X222222222X
X111111111X
X.........X
XXXX...XXXX""", spawn=(5, 6)),
  dict(rows="""
XXXX===XXXX
X.........X
X.F.....F.X
X.........X
X..X...X..X
X.........X
X.........X
X...111...X
X.........X
X.R..o..R.X
X.........X
X.........X""", spawn=(1, 6)),
])
