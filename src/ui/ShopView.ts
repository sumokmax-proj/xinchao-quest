import { LEARN, L } from '../core/Lang';
import { bagSize, canBuy, type Inventory, type ShopItem } from '../core/Shop';
import type { ForgeSlot, UpgradeView } from '../core/Forge';
import { el, fmtDong } from './dom';

/** 대장간 위쪽의 강화 두 줄 (무기·갑옷) */
export interface ForgeRow extends UpgradeView {
  slot: ForgeSlot;
  icon: string; // 지금 차고 있는 장비의 그림
  effect: string; // 한 단계의 효과 ("공격력 +4")
}

/**
 * 상점 화면. 줄마다 베트남어 이름(크게)과 한국어·효과(작게), 오른쪽에 가격 버튼.
 * 살 수 없는 줄은 버튼이 흐려지고 이유가 짧게 (가짐 / 골드 부족 / 먼저 필요 / 가방 가득).
 * 장신구는 하나만 착용: 가진 장신구는 "착용" 버튼, 차고 있는 것은 "착용 중" (결정 #30)
 */
export class ShopView {
  private items: readonly ShopItem[] = [];
  /** 대장간이면 강화 줄, 아니면 빈 목록 (Game이 채움) */
  forgeRows: () => ForgeRow[] = () => [];
  onUpgrade: (slot: ForgeSlot) => void = () => {};

  /** allItems: 가방 칸 수를 셀 때 쓰는 전체 상품 (도시락통) */
  constructor(
    private onBuy: (id: string) => void,
    private allItems: readonly ShopItem[],
  ) {
    el('btnShopClose').addEventListener('click', () => this.close());
  }

  open(items: readonly ShopItem[], inv: Inventory, gold: number, title: string, greet = ''): void {
    this.items = items;
    el('shopTitle').textContent = title;
    el('shopGreet').textContent = greet;
    el('shopOv').hidden = false;
    this.render(inv, gold);
  }

  close(): void {
    el('shopOv').hidden = true;
  }

  get isOpen(): boolean {
    return !el('shopOv').hidden;
  }

  /** 강화 한 줄: 그림(단계 배지) · 이름 · 재료 막대 · 골드 버튼 */
  private forgeRow(r: ForgeRow): HTMLElement {
    const row = document.createElement('div');
    row.className = 'shoprow forge' + (r.max ? ' owned' : '');
    const icon = document.createElement('span');
    icon.className = 'sicon ' + r.icon;
    const wrap = document.createElement('span');
    wrap.className = 'ficon';
    wrap.append(icon);
    if (r.level) {
      const badge = document.createElement('i');
      badge.textContent = '+' + r.level;
      wrap.append(badge);
    }
    const many = r.parts.length > 1; // 단련 (+7부터): 재료 여러 가지
    const body = document.createElement('span');
    body.className = 'sbody';
    const name = document.createElement('b');
    name.textContent = (r.slot === 'weapon' ? L('무기 ') : L('갑옷 ')) + (many ? L('단련') : L('강화'));
    body.append(name);
    const small = document.createElement('small');
    small.textContent = r.max ? L('끝까지 강화했어요') : r.effect;
    body.append(small);
    const bars = document.createElement('span');
    bars.className = 'fbars' + (many ? ' many' : '');
    for (const p of r.parts) {
      const bar = document.createElement('span');
      bar.className = 'fbar' + (p.have >= p.need ? ' full' : '');
      bar.style.setProperty('--c', p.mat.color);
      bar.style.setProperty('--p', String(Math.min(1, p.have / p.need)));
      const label = document.createElement('em');
      label.innerHTML = `<span lang="${LEARN}"></span><small></small><b></b>`;
      label.querySelector('span')!.textContent = p.mat.vi;
      label.querySelector('small')!.textContent = many ? '' : p.mat.ko; // 여러 줄이면 이름과 수만
      label.querySelector('b')!.textContent = `${p.have}/${p.need}`;
      bar.append(label);
      bars.append(bar);
    }
    if (r.parts.length && !many) body.append(bars);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'buy';
    btn.dataset.up = r.slot;
    btn.disabled = !r.ok;
    if (!r.max && !r.ok && r.parts.every((p) => p.have >= p.need)) btn.classList.add('poor'); // 재료는 됐고 골드만 모자람
    btn.textContent = r.max ? L('최고') : fmtDong(r.gold);
    btn.addEventListener('click', () => this.onUpgrade(r.slot));
    row.append(wrap, body, btn);
    if (many) row.append(bars); // 여러 줄은 글·버튼 아래에 줄 전체 너비로
    return row;
  }

  render(inv: Inventory, gold: number): void {
    el('shopGold').textContent = fmtDong(gold);
    const list = el('shopList');
    list.replaceChildren();
    if (this.items.some((x) => x.kind === 'gear')) for (const r of this.forgeRows()) list.appendChild(this.forgeRow(r));
    for (const it of this.items) {
      const check = canBuy(it, inv, gold, this.allItems);
      const trinket = (it.slot === 'trinket' || it.slot === 'style') && check === 'owned';
      const worn = trinket && (it.slot === 'style' ? inv.style : inv.trinket) === it.id;
      const row = document.createElement('div');
      row.className = 'shoprow' + (check === 'owned' && !trinket ? ' owned' : '') + (worn ? ' worn' : '');
      const icon = document.createElement('span');
      icon.className = 'sicon ' + it.id;
      const body = document.createElement('span');
      body.className = 'sbody';
      const vi = document.createElement('b');
      vi.lang = LEARN;
      vi.textContent = it.vi;
      const ko = document.createElement('small');
      const have = it.kind === 'consumable' ? L` · 가방 ${inv.bag.length}/${bagSize(this.allItems, inv)}` : '';
      ko.textContent = `${it.ko} · ${it.desc}${have}`;
      body.append(vi, ko);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'buy';
      btn.dataset.id = it.id;
      btn.disabled = check !== 'ok' && !(trinket && (!worn || it.slot === 'style'));
      const label: Record<string, string> = { owned: L('가짐'), full: L('가방 가득'), requires: L('잠김') };
      btn.textContent = worn ? (it.slot === 'style' ? L('검으로') : L('착용 중')) : trinket ? L('착용') : label[check] ?? fmtDong(it.price);
      if (check === 'gold') btn.classList.add('poor');
      btn.addEventListener('click', () => this.onBuy(it.id));
      row.append(icon, body, btn);
      list.appendChild(row);
    }
  }
}
