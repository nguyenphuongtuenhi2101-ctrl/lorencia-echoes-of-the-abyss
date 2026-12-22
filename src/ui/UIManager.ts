import type { ClassType, Item, ItemSlot, JewelType, Monster, Player, PotionType, SkillKey, StatKey, UpgradeResult } from '../types/game';
import { ALL_CLASSES, CLASS_CONFIG, ENHANCE_RATES, SKILLS, SLOT_LABELS, SLOT_ORDER, UPGRADE_LABEL } from '../config/gameConfig';
import { STAT_INFO, countPotions, itemAttack, itemDefense } from '../systems/StatSystem';
import { EnhancementSystem } from '../systems/EnhancementSystem';
export type MessageKind = 'info' | 'loot' | 'warn' | 'buff' | 'level';
export type ModalKind = 'char' | 'inv' | 'chaos';
export interface UIActions { onStart(cls: ClassType): void;
  onToggleMute(): boolean;
  onSpendStat(stat: StatKey): void;
  onEquipItem(invIndex: number, targetSlot?: ItemSlot): string | void;
  onUnequip(slot: ItemSlot): void;
  onUseItem(invIndex: number): string | void;
  onUsePotion(kind: PotionType): string | void;
  onApplyJewel(invIndex: number, slot: ItemSlot): string | void;
  onChaosCombine(equipSlot: ItemSlot, mats: number[]): UpgradeResult | string | void; }
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string): string => s.replace(/[&<>"']/g, (ch) => ESC[ch] ?? ch);
const STATS: StatKey[] = ['str', 'agi', 'vit', 'ene'];
const SKILL_KEYS: SkillKey[] = ['Q', 'W', 'E'];
const MATERIALS: JewelType[] = ['bless', 'soul', 'chaos'];
function glowClass(level: number): number { return level >= 13 ? 4 : level >= 11 ? 3 : level >= 9 ? 2 : level >= 7 ? 1 : 0; }
function itemIcon(it: Item): string { if (it.kind === 'jewel') return it.jewel === 'bless' ? '◈' : it.jewel === 'soul' ? '❖' : '✹';
  if (it.kind === 'potion') return it.potion === 'hp' ? '♥' : '◆';
  if (it.wingType === 'satan') return '✷'; if (it.wingType === 'angel') return '✧'; if (it.wingType === 'elf') return '❋';
  return ({ weapon: '⚔', offhand: '⬟', helmet: '♛', armor: '♜', pants: '♝', gloves: '♟', boots: '♞', wings: '✦' } as Record<ItemSlot, string>)[it.slot ?? 'weapon']; }
function itemColor(it: Item): string { if (it.kind === 'jewel') return it.jewel === 'bless' ? '#7fe8ff' : it.jewel === 'soul' ? '#d9a0ff' : '#ffb35c';
  if (it.kind === 'potion') return it.potion === 'hp' ? '#ff6b78' : '#73bdff';
  if (it.wingType === 'satan') return '#ff7c82'; if (it.wingType === 'angel') return '#ffe7a6'; if (it.wingType === 'elf') return '#9ff0b0';
  return it.rarity === 'excellent' ? '#ffd36a' : '#cbd8e8'; }
function itemTip(it: Item): string { const lvl = it.kind === 'equipment' ? ` +${it.level}` : '', luck = it.hasLuck ? ' • Luck' : '';
  const parts: string[] = []; if (it.kind === 'equipment') { const a = itemAttack(it), d = itemDefense(it); if (a > 0) parts.push(`Attack ${a}`); if (d > 0) parts.push(`Defense ${d}`); }
  return `${it.name}${lvl}${luck}${parts.length ? '\n' + parts.join(' • ') : ''}\n${it.description}`; }
export class UIManager { private root: HTMLElement;
  private actions: UIActions;
  private player: Player | null = null;
  private selectedClass: ClassType = 'DK';
  private modal: ModalKind | null = null;
  private selectedJewel: number | null = null;
  private chaosEquip: ItemSlot | null = null;
  private chaosMats: Record<JewelType, number | null> = { bless: null, soul: null, chaos: null };
  private forgeMsg: { text: string; tone: 'good' | 'bad' | 'info' } | null = null;
  private started = false;
  private cache = new Map<string, string>();
  private skillEls: { el: HTMLElement; cd: HTMLElement; txt: HTMLElement; max: number }[] = [];
  constructor(actions: UIActions) { this.actions = actions;
    const host = document.getElementById('uiRoot');
    if (!host) throw new Error('Missing #uiRoot mount');
    this.root = host;
    this.root.innerHTML = this.markup();
    this.bindStatic();
    this.updateSoundLabel(false); }
  private markup(): string { return `<div id="hud" class="hidden">
      <div id="hud-top"><div id="hud-left"><div id="zoneTag"><i>◆</i><span id="zoneText">Lorencia</span></div><div id="buffs"></div></div>
        <div id="bossBar" class="hidden"><div id="bossName"></div><div class="boss-track"><div id="bossFill"></div></div></div>
        <div id="hud-right"><button class="icon-btn" id="soundBtn" title="Toggle sound">♪</button></div></div>
      <div id="deathBanner" class="hidden"><h2>YOU HAVE FALLEN</h2><p id="deathText"></p></div>
      <div id="hud-bottom">
        <div class="orb-wrap"><div class="orb hp"><div class="orb-fill" id="hpFill"></div><span id="hpText">0 / 0</span></div><small>HEALTH</small></div>
        <div class="hud-panel" id="hud-center"><div id="skillRow">
          <div class="quickslot potion hp" id="hpQuick" title="Drink Healing Potion [1]"><span class="icon">♥</span><kbd>1</kbd><b id="hpCount">0</b></div>
          <div id="skills" style="display:flex;gap:8px"></div>
          <div class="quickslot potion mp" id="mpQuick" title="Drink Mana Potion [2]"><span class="icon">◆</span><kbd>2</kbd><b id="mpCount">0</b></div>
          </div><div id="xpBar"><div id="xpFill"></div><span id="xpText">0 / 0 XP</span></div>
          <div id="hud-actions"><span id="charMini">Lv <b id="levelNum">1</b><em id="className"></em></span>
            <button class="hud-btn" data-modal="char"><kbd>C</kbd> Character</button><button class="hud-btn" data-modal="inv"><kbd>I</kbd> Inventory</button><button class="hud-btn" data-modal="chaos"><kbd>M</kbd> Chaos Machine</button></div>
        </div>
        <div class="orb-wrap"><div class="orb mp"><div class="orb-fill" id="mpFill"></div><span id="mpText">0 / 0</span></div><small>MANA</small></div>
      </div><div id="hintBar">Click ground to move • Click an enemy to attack • SPACE loot nearby • Q W E skills • 1 2 potions • C / I / M panels</div>
      <div id="toasts"></div></div>
      <div id="modalLayer"><div class="modal" id="modalBox"></div></div>
      <div id="startOverlay">${this.startMarkup()}</div>`; }
  private startMarkup(): string { const maxima: Record<StatKey, number> = { str: 1, agi: 1, vit: 1, ene: 1 };
    for (const cls of ALL_CLASSES) for (const k of STATS) maxima[k] = Math.max(maxima[k], CLASS_CONFIG[cls].baseStats[k]);
    const labels: Record<StatKey, string> = { str: 'Might', agi: 'Swiftness', vit: 'Vitality', ene: 'Arcana' };
    const cards = ALL_CLASSES.map((cls) => { const c = CLASS_CONFIG[cls], bars = STATS.map((k) => `<div class="cs-row"><span>${labels[k]}</span><i style="width:${Math.round(c.baseStats[k] / maxima[k] * 100)}%"></i></div>`).join('');
      const skills = SKILL_KEYS.map((k) => { const s = SKILLS[cls][k]; return `<li><b>${k} · ${esc(s.name)}</b> ${esc(s.description)}</li>`; }).join('');
      return `<button type="button" class="class-card${cls === this.selectedClass ? ' selected' : ''}" data-cls="${cls}" style="--accent:${c.accent};--glow:${c.accent}44">
        <div class="card-crest"><div class="crest-ring">${c.crest}</div></div><div class="card-role">${esc(c.role)}</div><h2>${esc(c.name)}</h2><div class="card-title">${esc(c.title)}</div>
        <p class="card-desc">${esc(c.description)}</p><div class="card-stats">${bars}</div><ul class="card-skills">${skills}</ul></button>`; }).join('');
    return `<div class="start-frame"><div class="start-kicker">A Dark Fantasy Isometric Action RPG</div><h1>LORENCIA<span>Echoes of the Abyss</span></h1>
      <p class="start-lead">The courtyard still glows. Beyond its stones, the dead have learned to wield the dark. Choose a champion, descend the ruined paths, and forge a legend from jewel and steel.</p>
      <div class="class-cards">${cards}</div>
      <div class="start-footer"><span class="start-hint">Choose your champion, then enter Lorencia.</span><button type="button" class="gold-btn" id="enterBtn">Enter Lorencia <span>↵</span></button></div>
      <div class="start-controls">CLICK to move / target · Q W E skills · 1 2 potions · SPACE loot · C Character · I Inventory · M Chaos Machine</div></div>
      <button type="button" class="sound-chip" id="startSoundBtn">♪ Sound On</button>`; }
  private bindStatic(): void { const start = this.el('startOverlay');
    start.addEventListener('click', (e) => { const card = (e.target as HTMLElement).closest<HTMLElement>('.class-card'); if (card && card.dataset.cls) this.selectClass(card.dataset.cls as ClassType); });
    start.addEventListener('dblclick', (e) => { const card = (e.target as HTMLElement).closest<HTMLElement>('.class-card'); if (card) { this.selectClass(card.dataset.cls as ClassType); this.enterGame(); } });
    start.addEventListener('click', (e) => { if ((e.target as HTMLElement).id === 'enterBtn') this.enterGame(); if ((e.target as HTMLElement).id === 'startSoundBtn') this.toggleSound(); });
    const hud = this.el('hud');
    hud.addEventListener('click', (e) => { const t = e.target as HTMLElement, btn = t.closest<HTMLElement>('[data-modal]');
      if (t.closest('#soundBtn')) { this.toggleSound(); return; }
      if (btn?.dataset.modal) { this.toggleModal(btn.dataset.modal as ModalKind); return; }
      if (t.closest('#hpQuick')) this.quickPotion('hp');
      if (t.closest('#mpQuick')) this.quickPotion('mp'); });
    const layer = this.el('modalLayer'), box = this.el('modalBox');
    layer.addEventListener('click', (e) => { if (e.target === layer) this.closeModal(); });
    box.addEventListener('click', (e) => this.modalClick(e));
    box.addEventListener('change', (e) => this.modalChange(e));
    box.addEventListener('dragstart', (e) => this.dragStart(e));
    box.addEventListener('dragover', (e) => this.dragOver(e));
    box.addEventListener('dragleave', (e) => this.dragLeave(e));
    box.addEventListener('drop', (e) => this.drop(e));
    box.addEventListener('dragend', () => this.clearDragOver()); }
  private el(id: string): HTMLElement { const node = this.root.querySelector<HTMLElement>(`#${id}`); if (!node) throw new Error(`Missing #${id}`); return node; }
  private get modalBox(): HTMLElement { return this.el('modalBox'); }
  selectClass(cls: ClassType): void { if (this.started || !ALL_CLASSES.includes(cls)) return;
    this.selectedClass = cls;
    this.root.querySelectorAll<HTMLElement>('.class-card').forEach((card) => card.classList.toggle('selected', card.dataset.cls === cls)); }
  enterSelected(): void { if (!this.started) this.enterGame(); }
  private enterGame(): void { if (this.started) return; this.actions.onStart(this.selectedClass); }
  beginGame(player: Player): void { this.player = player; this.started = true;
    this.el('startOverlay').classList.add('hidden'); this.el('hud').classList.remove('hidden');
    this.renderSkillSlots(player.cls);
    this.cache.clear(); }
  blocksGameplay(): boolean { return !this.started || this.modal !== null; }
  private toggleSound(): void { const muted = this.actions.onToggleMute(); this.updateSoundLabel(muted); }
  private updateSoundLabel(muted: boolean): void { const sb = this.root.querySelector<HTMLElement>('#soundBtn'), st = this.root.querySelector<HTMLElement>('#startSoundBtn');
    if (sb) { sb.textContent = muted ? '∅' : '♪'; sb.title = muted ? 'Sound off — click to unmute' : 'Sound on — click to mute'; }
    if (st) st.textContent = muted ? '♪ Sound Off' : '♪ Sound On'; }
  private renderSkillSlots(cls: ClassType): void { const host = this.el('skills'); host.innerHTML = '';
    this.skillEls = SKILL_KEYS.map((k) => { const s = SKILLS[cls][k], el = document.createElement('div');
      el.className = 'skill-slot'; el.dataset.key = k; el.title = `${s.name} [${k}] — ${s.description} (${s.manaCost} MP, ${s.cooldown}s cooldown)`;
      el.style.setProperty('--sc', s.color);
      el.innerHTML = `<span class="glyph">${s.glyph}</span><kbd>${k}</kbd><span class="cost">${s.manaCost}</span><div class="cd"></div><span class="cdtext"></span>`;
      host.appendChild(el);
      return { el, cd: el.querySelector<HTMLElement>('.cd')!, txt: el.querySelector<HTMLElement>('.cdtext')!, max: s.cooldown }; }); }
  setText(id: string, text: string): boolean { const key = `t:${id}`; if (this.cache.get(key) === text) return false; this.cache.set(key, text);
    const node = this.root.querySelector<HTMLElement>(`#${id}`); if (node) node.textContent = text; return true; }
  private setHtml(id: string, html: string): void { const key = `h:${id}`; if (this.cache.get(key) === html) return; this.cache.set(key, html); const node = this.root.querySelector<HTMLElement>(`#${id}`); if (node) node.innerHTML = html; }
  private setStyle(id: string, prop: string, val: string): void { const key = `s:${id}:${prop}`; if (this.cache.get(key) === val) return; this.cache.set(key, val); const node = this.root.querySelector<HTMLElement>(`#${id}`); if (node) node.style.setProperty(prop, val); }
  private setShown(id: string, shown: boolean): void { const key = `v:${id}`; if (this.cache.get(key) === String(shown)) return; this.cache.set(key, String(shown)); this.root.querySelector<HTMLElement>(`#${id}`)?.classList.toggle('hidden', !shown); }
  update(player: Player, boss: Monster | null, zone: string, _time?: number): void { if (!this.started) return;
    this.player = player;
    const d = player.derived, hpPct = Math.max(0, Math.min(100, player.hp / d.maxHp * 100)), mpPct = Math.max(0, Math.min(100, player.mp / d.maxMp * 100));
    this.setText('hpText', `${Math.ceil(player.hp)} / ${Math.round(d.maxHp)}`); this.setStyle('hpFill', 'height', `${hpPct}%`);
    this.setText('mpText', `${Math.ceil(player.mp)} / ${Math.round(d.maxMp)}`); this.setStyle('mpFill', 'height', `${mpPct}%`);
    this.setText('hpCount', String(countPotions(player, 'hp'))); this.setText('mpCount', String(countPotions(player, 'mp')));
    this.setText('zoneText', zone); this.setText('levelNum', String(player.level)); this.setText('className', CLASS_CONFIG[player.cls].name);
    this.setStyle('xpFill', 'width', `${Math.max(0, Math.min(100, player.xp / player.xpNext * 100))}%`); this.setText('xpText', `${Math.floor(player.xp)} / ${player.xpNext} XP`);
    for (const s of this.skillEls) { const key = s.el.dataset.key as SkillKey, cd = player.cooldown[key];
      this.setStyle2(s.cd, 'height', `${Math.max(0, Math.min(100, cd / s.max * 100))}%`);
      const label = cd > 0 ? (cd >= 1 ? `${Math.ceil(cd)}` : cd.toFixed(1)) : '';
      if (s.txt.textContent !== label) s.txt.textContent = label;
      s.el.style.opacity = player.mp < SKILLS[player.cls][key].manaCost ? '.55' : '1'; }
    const buffs: string[] = [];
    if (player.swellTime > 0) buffs.push(`<span class="buff-chip">Swell Life · ${Math.ceil(player.swellTime)}s · +30% Max HP</span>`);
    if (player.elfBuffTime > 0) buffs.push(`<span class="buff-chip">Forest Blessing · ${Math.ceil(player.elfBuffTime)}s · +25% ATK/DEF</span>`);
    this.setHtml('buffs', buffs.join(''));
    this.setShown('bossBar', Boolean(boss));
    if (boss) { this.setText('bossName', `Lv.${boss.level} · ${boss.name.toUpperCase()}`); this.setStyle('bossFill', 'width', `${Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100))}%`); }
    this.setShown('deathBanner', player.dead);
    if (player.dead) this.setText('deathText', `The healing fountain will call you back in ${Math.max(0, player.respawnTimer).toFixed(1)}s`); }
  private setStyle2(node: HTMLElement, prop: string, val: string): void { if (node.style.getPropertyValue(prop) !== val) node.style.setProperty(prop, val); }
  notify(text: string, kind: MessageKind = 'info'): void { const host = this.el('toasts');
    while (host.children.length >= 4) host.firstElementChild?.remove();
    const el = document.createElement('div'); el.className = `toast ${kind}`; el.textContent = text; host.appendChild(el);
    const ms = kind === 'level' ? 5200 : 3900;
    window.setTimeout(() => { el.classList.add('out'); window.setTimeout(() => el.remove(), 380); }, ms); }
  private quickPotion(kind: PotionType): void { if (!this.player || !this.started) return;
    const msg = this.actions.onUsePotion(kind); if (msg) this.notify(msg, 'info'); }
  toggleModal(kind: ModalKind): void { if (!this.started || !this.player) return;
    if (this.modal === kind) { this.closeModal(); return; }
    this.modal = kind; this.selectedJewel = null; this.forgeMsg = null; if (kind === 'chaos') { this.chaosEquip = null; this.chaosMats = { bless: null, soul: null, chaos: null }; }
    this.el('modalLayer').classList.add('open'); this.renderModal(); }
  closeModal(): void { this.modal = null; this.selectedJewel = null; this.forgeMsg = null; this.el('modalLayer').classList.remove('open'); this.modalBox.innerHTML = ''; }
  private renderModal(): void { const p = this.player; if (!p || !this.modal) return;
    if (this.modal === 'chaos') this.syncChaos(p);
    this.modalBox.innerHTML = this.modal === 'char' ? this.charHtml(p) : this.modal === 'inv' ? this.invHtml(p) : this.chaosHtml(p); }
  private head(title: string, subtitle: string): string { return `<div class="modal-head"><div><h2>${title}</h2><p>${esc(subtitle)}</p></div><button class="close-btn" data-action="close" aria-label="Close">✕</button></div>`; }
  private charHtml(p: Player): string { const d = p.derived, rows = STATS.map((k) => `<div class="stat-row"><div><span>${STAT_INFO[k].label}</span><small>${STAT_INFO[k].hint}</small></div><b>${p.stats[k]}</b><button class="plus-btn" data-action="stat" data-stat="${k}" ${p.points <= 0 ? 'disabled' : ''} title="Spend 1 attribute point">+</button></div>`).join('');
    const derived = [['Attack', `${Math.round(d.minAttack)} – ${Math.round(d.maxAttack)}`], ['Wizardry DMG', `${Math.round(d.wizardry)}`], ['Defense', `${Math.round(d.defense)}`], ['Attack Speed', `${d.attackSpeed.toFixed(2)} / s`], ['Maximum HP', `${d.maxHp}`], ['Maximum MP', `${d.maxMp}`], ['Critical Rate', `${d.critRate.toFixed(1)}%`], ['Excellent Rate', `${d.excellentRate.toFixed(1)}%`], ['Move Speed', `${d.moveSpeed.toFixed(1)}`], ['Total Damage', `${Math.round(d.damageMult * 100)}%`]]
      .map(([k, v]) => `<div class="derived"><span>${k}</span><b>${v}</b></div>`).join('');
    const buffs: string[] = [];
    if (p.swellTime > 0) buffs.push(`Swell Life (${Math.ceil(p.swellTime)}s)`); if (p.elfBuffTime > 0) buffs.push(`Forest Blessing (${Math.ceil(p.elfBuffTime)}s)`);
    return `${this.head('Character', `${CLASS_CONFIG[p.cls].title} • Level ${p.level} ${esc(CLASS_CONFIG[p.cls].name)}`)}
      <div class="stats-layout"><div><h3 class="section-title">Attributes</h3><div class="points-badge">${p.points} attribute point${p.points === 1 ? '' : 's'} available · +5 per level</div>${rows}
        <p class="equiv-line">Every level grants <b>5 points</b>. Spend them here to sharpen your build; gear and buffs recalculate instantly.<br><br>
        <b>Experience:</b> ${Math.floor(p.xp)} / ${p.xpNext} XP (${Math.max(0, p.xpNext - Math.floor(p.xp))} to next level)<br><b>Kills:</b> ${p.kills} · <b>Gold:</b> ${p.gold}<br><b>Wings:</b> ${p.equipment.wings ? esc(p.equipment.wings.name) : 'none yet'}<br><b>Active buffs:</b> ${buffs.length ? esc(buffs.join(' · ')) : 'none'}</p></div>
        <div><h3 class="section-title">Combat Statistics</h3><div class="derived-grid">${derived}</div>
        <p class="equiv-line">Wings grant <b>+35% movement speed</b> and <b>+25% damage</b>. Excellent items add crit and excellent rates. Critical hits deal blue <b>165%</b> damage; Excellent hits deal green <b>120%</b> damage and ignore defense.</p></div></div>`; }
  private equipCell(p: Player, slot: ItemSlot): string { const it = p.equipment[slot], gl = it ? glowClass(it.level) : 0;
    const cls = `equip-slot${it ? '' : ' empty'}${it?.rarity === 'excellent' ? ' r-excellent' : ''}${gl ? ` glow-${gl}` : ''}`;
    const drag = it ? ` draggable="true" data-src="eq:${slot}"` : '';
    const body = it ? `<span class="slot-label">${SLOT_LABELS[slot]}</span><span><span class="ico" style="color:${itemColor(it)}">${itemIcon(it)}</span>${esc(it.name)}</span>${it.level > 0 ? `<span class="item-plus">+${it.level}</span>` : ''}${it.hasLuck ? '<span class="item-luck">LUCK</span>' : ''}` : `<span class="slot-label">${SLOT_LABELS[slot]}</span>Empty ${SLOT_LABELS[slot].toLowerCase()}`;
    return `<div class="${cls}" data-action="equip-slot" data-slot="${slot}"${drag} title="${esc(it ? itemTip(it) : `Empty ${SLOT_LABELS[slot]} slot`)}">${body}</div>`; }
  private invCell(it: Item | null, i: number): string { if (!it) return `<div class="inv-slot empty" data-index="${i}"></div>`;
    const gl = glowClass(it.level), cls = `inv-slot${it.kind === 'jewel' ? ' jewel' : ''}${it.rarity === 'excellent' ? ' r-excellent' : ''}${gl ? ` glow-${gl}` : ''}${this.selectedJewel === i ? ' selected' : ''}`;
    const stack = it.kind === 'potion' ? `<span style="position:absolute;left:5px;top:3px;font:700 9px/1 'Segoe UI',sans-serif;color:#eee6d6">×${it.count ?? 1}</span>` : '';
    return `<div class="${cls}" data-action="inv-item" data-index="${i}" data-src="inv:${i}" draggable="${it.kind === 'potion' ? 'false' : 'true'}" title="${esc(itemTip(it))}">${stack}<span class="ico" style="color:${itemColor(it)}">${itemIcon(it)}</span><span class="nm">${esc(it.name)}</span>${it.level > 0 ? `<span class="item-plus">+${it.level}</span>` : ''}${it.hasLuck ? '<span class="item-luck">L</span>' : ''}</div>`; }
  private invHtml(p: Player): string { const selected = this.selectedJewel !== null ? p.inventory[this.selectedJewel] : null;
    const banner = selected?.kind === 'jewel' ? `<div class="jewel-banner">Selected ${esc(selected.name)} — click an equipped item or drop it onto a slot to apply it.</div>` : '';
    const equip = SLOT_ORDER.map((s) => this.equipCell(p, s)).join('');
    const cells = p.inventory.map((it, i) => this.invCell(it, i)).join('');
    return `${this.head('Inventory', 'Click or drag to equip, swap, consume and enhance.')}<div class="inv-layout"><div><h3 class="section-title">Equipped</h3><div class="equip-grid">${equip}</div>
      <p class="inv-hint"><b>Click</b> — equip / use / unequip an item. Select a jewel, then click a gear slot (or drag it onto one) to enhance it.<br><br><b>Drag</b> equipment or jewels onto equipment slots. Drag equipped gear back into the satchel to remove it. Hover any item for exact stats.</p></div>
      <div><h3 class="section-title">Satchel · 6 × 4</h3>${banner}<div class="inv-grid" id="invGrid">${cells}</div>
      <p class="inv-hint"><b>Bless</b> → +0 to +6 · 100%. <b>Soul</b> → +6 to +9 · 50% (+25% with Luck). Failure drops 1 level; +8 → +9 failure resets to +0. <b>Gear above +9</b> requires the Chaos Machine [M].</p></div></div>`; }
  private syncChaos(p: Player): void { if (!this.chaosEquip || !p.equipment[this.chaosEquip]) { this.chaosEquip = SLOT_ORDER.find((s) => { const it = p.equipment[s]; return it ? EnhancementSystem.canApply('chaos', it) : false; }) ?? SLOT_ORDER.find((s) => Boolean(p.equipment[s])) ?? null; }
    for (const k of MATERIALS) { const idx = this.chaosMats[k], it = idx === null ? null : p.inventory[idx];
      if (!it || it.kind !== 'jewel' || it.jewel !== k) { const found = p.inventory.findIndex((x) => x?.kind === 'jewel' && x.jewel === k); this.chaosMats[k] = found >= 0 ? found : null; } } }
  private chaosHtml(p: Player): string { const equipped = SLOT_ORDER.filter((s) => p.equipment[s]);
    const buttons = equipped.length ? equipped.map((s) => { const it = p.equipment[s]!, gl = glowClass(it.level), sel = this.chaosEquip === s; return `<button type="button" class="equip-slot${it.rarity === 'excellent' ? ' r-excellent' : ''}${gl ? ` glow-${gl}` : ''}" data-action="chaos-equip" data-slot="${s}" style="${sel ? 'border-color:#e0b96a;box-shadow:0 0 14px #d5a63f55' : ''}"><span class="slot-label">${SLOT_LABELS[s]}</span><span><span class="ico" style="color:${itemColor(it)}">${itemIcon(it)}</span>${esc(it.name)}</span>${it.level > 0 ? `<span class="item-plus">+${it.level}</span>` : ''}</button>`; }).join('') : '<div class="jewel-banner">Equip an item first.</div>';
    const sel = this.chaosEquip ? p.equipment[this.chaosEquip] : null;
    const ready = Boolean(sel && EnhancementSystem.canApply('chaos', sel));
    const selects = MATERIALS.map((k) => { const opts = p.inventory.map((it, i) => it?.kind === 'jewel' && it.jewel === k ? { it, i } : null).filter((v): v is { it: Item; i: number } => v !== null);
      const current = this.chaosMats[k];
      const body = opts.length ? opts.map((o) => `<option value="${o.i}" ${current === o.i ? 'selected' : ''}>${esc(o.it.name)} #${o.i + 1}</option>`).join('') : '<option value="">None available</option>';
      return `<div class="mat-cell"><label>${UPGRADE_LABEL[k].replace('Jewel of ', '')}</label><select class="mat-select" data-mat="${k}" ${opts.length ? '' : 'disabled'}>${body}</select></div>`; }).join('');
    let elig = 'Select an item above.';
    if (sel) { if (sel.level < ENHANCE_RATES.chaosMin) elig = `<b>${esc(sel.name)} +${sel.level}</b> needs <b>+9</b> first. Raise it with Bless and Soul jewels, then return to the machine.`;
      else if (sel.level > ENHANCE_RATES.chaosMax) elig = `<b>${esc(sel.name)} +${sel.level}</b> has reached the mortal limit of <b>+15</b>.`;
      else { const chance = Math.round(EnhancementSystem.chaosChance(sel) * 100); elig = `<b>${esc(sel.name)} +${sel.level} → +${sel.level + 1}</b> · Success chance <b style="color:#ffe08a">${chance}%</b> · <span style="color:#ff9d8d">Failure destroys the item.</span>`; } }
    const matsReady = MATERIALS.every((k) => { const idx = this.chaosMats[k], it = idx === null ? null : p.inventory[idx]; return Boolean(it && it.kind === 'jewel' && it.jewel === k); });
    const canForge = ready && matsReady, msg = this.forgeMsg;
    const rates = ENHANCE_RATES.chaos.map((c, i) => `<span class="rate-chip">+${9 + i} → +${10 + i}: ${Math.round(c * 100)}%</span>`).join('');
    return `${this.head("Chaos Goblin's Machine", 'Forge volatile power beyond +9. The machine gives no second chances.')}<div class="chaos-layout"><div><h3 class="section-title">1 · Offer an equipped item</h3><div class="equip-grid">${buttons}</div>
      <div class="forge-box"><h3 class="section-title">2 · Load catalysts</h3><div class="mat-row">${selects}</div><p class="inv-hint" style="margin:0 0 8px">${elig}</p>
      <div class="forge-result ${msg ? msg.tone : ''}">${msg ? esc(msg.text) : 'The goblin grins, oiling a lever. One Chaos, one Bless and one Soul are needed for every attempt.'}</div>
      <button type="button" class="gold-btn forge-btn" data-action="chaos-combine" ${canForge ? '' : 'disabled'}>Invoke the Machine${sel && ready && canForge ? ` · ${Math.round(EnhancementSystem.chaosChance(sel) * 100)}%` : ''}</button></div></div>
      <div><h3 class="section-title">Rules of the Forge</h3><ul class="rule-list"><li><b>${UPGRADE_LABEL.bless}</b> — +0 → +6, always succeeds (100%).</li><li><b>${UPGRADE_LABEL.soul}</b> — +6 → +9 at <b>50%</b>, or <b>75%</b> with Luck. Failure removes 1 level; failing +8 → +9 resets to +0.</li>
      <li><b>${UPGRADE_LABEL.chaos} + Bless + Soul</b> — +9 → +15. All three materials are consumed. Failure destroys the item.</li></ul><div class="rate-list">${rates}</div>
      <p class="inv-hint">Use the <b>Inventory [I]</b> to apply Bless and Soul jewels directly. The machine only accepts equipment at +9 through +14; direct jewels become inert at their cap.</p></div></div>`; }
  private syncSelections(): void { const p = this.player; if (!p) return; if (this.selectedJewel !== null && !(p.inventory[this.selectedJewel]?.kind === 'jewel')) this.selectedJewel = null; }
  private modalClick(e: MouseEvent): void { const p = this.player, t = e.target as HTMLElement, actionEl = t.closest<HTMLElement>('[data-action]');
    if (!p || !actionEl) return;
    const action = actionEl.dataset.action;
    if (action === 'close') { this.closeModal(); return; }
    if (action === 'stat') { const stat = actionEl.dataset.stat as StatKey; if (stat) { this.actions.onSpendStat(stat); this.renderModal(); } return; }
    if (action === 'inv-item') { const idx = Number(actionEl.dataset.index), it = p.inventory[idx]; if (!it) return;
      if (it.kind === 'potion') { const msg = this.actions.onUseItem(idx); this.renderModal(); if (msg) this.notify(msg, 'info'); }
      else if (it.kind === 'jewel') { this.selectedJewel = this.selectedJewel === idx ? null : idx; this.renderModal(); }
      else { const msg = this.actions.onEquipItem(idx); this.selectedJewel = null; this.renderModal(); if (msg) this.notify(msg, 'info'); }
      return; }
    if (action === 'equip-slot') { const slot = actionEl.dataset.slot as ItemSlot; if (!slot) return;
      if (this.selectedJewel !== null) { const idx = this.selectedJewel, msg = this.actions.onApplyJewel(idx, slot); this.selectedJewel = null; this.syncSelections(); this.renderModal(); if (msg) this.notify(msg, 'loot'); } else { this.actions.onUnequip(slot); this.renderModal(); }
      return; }
    if (action === 'chaos-equip') { this.chaosEquip = actionEl.dataset.slot as ItemSlot; this.forgeMsg = null; this.renderModal(); return; }
    if (action === 'chaos-combine') { const eq = this.chaosEquip, mats = MATERIALS.map((k) => this.chaosMats[k]);
      if (!eq || mats.some((m) => m === null)) return;
      const result = this.actions.onChaosCombine(eq, mats as number[]);
      if (typeof result === 'string') this.forgeMsg = { text: result, tone: 'info' };
      else if (result) this.forgeMsg = { text: result.message, tone: result.success ? 'good' : 'bad' };
      this.chaosMats = { bless: null, soul: null, chaos: null }; this.selectedJewel = null; this.renderModal();
      if (this.forgeMsg) this.notify(this.forgeMsg.text, this.forgeMsg.tone === 'bad' ? 'warn' : this.forgeMsg.tone === 'good' ? 'level' : 'info'); } }
  private modalChange(e: Event): void { const target = e.target as HTMLSelectElement; if (!target.dataset.mat) return;
    const kind = target.dataset.mat as JewelType; this.chaosMats[kind] = target.value === '' ? null : Number(target.value); this.forgeMsg = null; this.renderModal(); }
  private dragStart(e: DragEvent): void { const target = (e.target as HTMLElement).closest<HTMLElement>('[data-src]'); const dt = e.dataTransfer; if (!target || !dt) return;
    const src = target.dataset.src ?? ''; dt.effectAllowed = 'move'; dt.setData('text/plain', src); dt.setData('application/x-lorencia-item', src); }
  private dragOver(e: DragEvent): void { const target = e.target as HTMLElement, slot = target.closest<HTMLElement>('.equip-slot[data-action="equip-slot"]'), grid = target.closest<HTMLElement>('#invGrid'); const dt = e.dataTransfer;
    if (!slot && !grid) return; e.preventDefault(); if (dt) dt.dropEffect = 'move'; this.clearDragOver(); if (slot) slot.classList.add('drag-over'); else grid?.classList.add('drag-over'); }
  private dragLeave(e: DragEvent): void { const target = e.target as HTMLElement; if (target.closest('.equip-slot') || target.id === 'invGrid') this.clearDragOver(); }
  private clearDragOver(): void { this.modalBox.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over')); }
  private drop(e: DragEvent): void { const p = this.player, dt = e.dataTransfer; if (!p || !dt) return; e.preventDefault(); this.clearDragOver();
    const src = dt.getData('application/x-lorencia-item') || dt.getData('text/plain'), target = e.target as HTMLElement;
    const slotEl = target.closest<HTMLElement>('.equip-slot[data-action="equip-slot"]'), grid = target.closest<HTMLElement>('#invGrid');
    let message: string | void = undefined;
    if (src.startsWith('inv:') && (slotEl || grid)) { const idx = Number(src.slice(4)), it = p.inventory[idx]; if (!it) return; const slot = slotEl?.dataset.slot as ItemSlot | undefined;
      if (it.kind === 'jewel') { if (slot) { message = this.actions.onApplyJewel(idx, slot); this.selectedJewel = null; } }
      else if (it.kind === 'equipment') message = this.actions.onEquipItem(idx, slot); } else if (src.startsWith('eq:') && grid) { const slot = src.slice(3) as ItemSlot; this.actions.onUnequip(slot); }
    this.syncSelections(); this.renderModal(); if (message) this.notify(message, 'loot'); } }
