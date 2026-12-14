import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { addDays, daysUntil, todayISO } from '../../core/domain';
import { formatDate } from '../../core/format';
import { HomebaseStore } from '../../core/homebase-store.service';
import { Warranty } from '../../core/models';

type WarrantyFilter = 'all' | 'active' | 'expiring' | 'expired';

@Component({
  selector: 'hb-warranties',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-heading">
      <div>
        <p class="eyebrow">COVERAGE, WITHOUT THE PAPER PILE</p>
        <h1>Know what’s <em>covered.</em></h1>
        <p class="intro">Warranty dates tied to the assets they protect.</p>
      </div>
      <a routerLink="/assets" class="button button-quiet">Manage asset records <span aria-hidden="true">↗</span></a>
    </section>

    <section class="warranty-summary">
      <article><span class="summary-icon active-icon">✓</span><div><small>ACTIVE COVERAGE</small><strong>{{ activeCount() }}</strong></div></article>
      <article><span class="summary-icon soon-icon">◷</span><div><small>EXPIRING SOON</small><strong>{{ expiringCount() }}</strong></div></article>
      <article><span class="summary-icon expired-icon">↗</span><div><small>EXPIRED</small><strong>{{ expiredCount() }}</strong></div></article>
    </section>

    <section class="warranty-panel">
      <header class="panel-header">
        <div><p class="eyebrow">KEEP AN EYE ON YOUR COVERAGE</p><h2>Warranties</h2></div>
        <label class="filter-label"><span class="sr-only">Filter warranties</span>
          <select [value]="filter()" (change)="setFilter($event)">
            <option value="all">All warranties</option><option value="active">Active</option><option value="expiring">Expiring soon</option><option value="expired">Expired</option>
          </select>
        </label>
      </header>
      @if (filteredWarranties().length) {
        <div class="warranty-list">
          @for (warranty of filteredWarranties(); track warranty.id) {
            <article class="warranty-row">
              <span class="warranty-mark" [class]="statusClass(warranty)" aria-hidden="true">{{ statusMark(warranty) }}</span>
              <div class="warranty-main">
                <a class="asset-name" routerLink="/assets">{{ store.assetById(warranty.assetId)?.name ?? 'Unknown asset' }}</a>
                <p>{{ warranty.provider || 'Provider not recorded' }} <span>·</span> Started {{ dateLabel(warranty.startDate) }}</p>
                @if (warranty.notes) { <small class="warranty-note">{{ warranty.notes }}</small> }
              </div>
              <div class="warranty-expiry">
                <small>EXPIRES</small><strong>{{ dateLabel(warranty.expiryDate) }}</strong>
                <span [class]="statusClass(warranty)">{{ statusLabel(warranty) }}</span>
              </div>
              <a class="row-arrow" routerLink="/assets" [attr.aria-label]="'View ' + (store.assetById(warranty.assetId)?.name ?? 'asset')">↗</a>
            </article>
          }
        </div>
      } @else {
        <div class="empty-state">
          <span class="empty-mark">⌑</span>
          @if (store.database().warranties.length === 0) {
            <h2>No coverage records yet</h2><p>Add warranty dates while creating or editing an asset.</p>
          } @else {
            <h2>No warranties in this view</h2><p>Try a different filter to see other coverage records.</p>
          }
          <a routerLink="/assets" class="button button-primary">Go to assets</a>
        </div>
      }
      <footer class="panel-footer">
        <span>{{ filteredWarranties().length }} {{ filteredWarranties().length === 1 ? 'record' : 'records' }}</span>
        <span>Expiring soon means within the next 30 days.</span>
      </footer>
    </section>
  `,
  styles: `
    :host { display:block; }
    .page-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; margin-bottom:25px; }
    .eyebrow { color:var(--muted); font-size:9px; font-weight:700; letter-spacing:1.15px; margin:0 0 8px; }
    h1 { margin:0; color:var(--ink); font:400 33px/1.2 var(--serif); letter-spacing:-.7px; }
    h1 em { color:#718b72; font-weight:400; }
    .intro { color:#79867e; font-size:11px; margin:8px 0 0; }
    .button { min-height:34px; display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:0 12px; border:1px solid #e1e6e1; border-radius:6px; color:#66736a; background:white; font:600 9px var(--sans); text-decoration:none; cursor:pointer; }
    .button:hover { border-color:#b9c9b9; background:#f4f8f3; color:#48694e; }
    .button-primary { border-color:transparent; color:white; background:var(--green-dark); }
    .warranty-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-bottom:16px; }
    .warranty-summary article { min-height:73px; display:flex; align-items:center; gap:11px; padding:13px 15px; border:1px solid var(--line); border-radius:8px; background:white; }
    .summary-icon { width:27px; height:27px; display:grid; place-items:center; border-radius:7px; font-size:12px; }
    .active-icon { color:#63836a; background:#edf4ed; }
    .soon-icon { color:#a17c49; background:#fbf3e7; }
    .expired-icon { color:#9b705e; background:#f8efeb; }
    .warranty-summary small, .warranty-summary strong { display:block; }
    .warranty-summary small { color:#89958d; font-size:8px; font-weight:700; letter-spacing:.8px; }
    .warranty-summary strong { margin-top:4px; color:#425147; font:400 20px/1 var(--serif); }
    .warranty-panel { overflow:hidden; border:1px solid var(--line); border-radius:9px; background:white; box-shadow:0 1px 2px #1e30240a; }
    .panel-header { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; padding:18px 20px 14px; border-bottom:1px solid #edf0ed; }
    .panel-header .eyebrow { margin-bottom:4px; font-size:8px; }
    h2 { margin:0; color:#38473d; font:400 20px var(--serif); }
    .filter-label select { min-width:125px; height:31px; padding:0 25px 0 9px; border:1px solid #e5e9e5; border-radius:5px; background:#fbfcfb; color:#69766d; font:9px var(--sans); }
    .warranty-row { display:flex; align-items:center; gap:12px; min-height:80px; padding:13px 20px; border-bottom:1px solid #eff1ef; }
    .warranty-row:last-child { border-bottom:0; }
    .warranty-mark { width:29px; height:29px; flex:0 0 29px; display:grid; place-items:center; border-radius:8px; color:#63836a; background:#edf4ed; font-size:11px; }
    .status-expiring { color:#a17c49 !important; background:#fbf3e7 !important; }
    .status-expired { color:#9b705e !important; background:#f8efeb !important; }
    .warranty-main { min-width:0; flex:1; }
    .asset-name { display:block; width:fit-content; max-width:100%; overflow:hidden; color:#435147; font-size:11px; font-weight:600; text-decoration:none; text-overflow:ellipsis; white-space:nowrap; }
    .asset-name:hover { color:#52795a; }
    .warranty-main p { margin:5px 0 0; overflow:hidden; color:#859087; font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
    .warranty-main p span { padding:0 3px; color:#bdc5be; }
    .warranty-note { display:block; max-width:520px; margin-top:4px; overflow:hidden; color:#9aa39c; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }
    .warranty-expiry { min-width:105px; display:flex; flex-direction:column; gap:4px; }
    .warranty-expiry small { color:#9aa39c; font-size:7px; font-weight:700; letter-spacing:.8px; }
    .warranty-expiry strong { color:#57655b; font-size:9px; font-weight:600; }
    .warranty-expiry > span { width:fit-content; padding:3px 6px; border-radius:10px; color:#5f7c64; background:#eff5ef; font-size:7px; }
    .row-arrow { color:#a0aaa2; font-size:12px; text-decoration:none; }
    .row-arrow:hover { color:#52795a; }
    .panel-footer { display:flex; justify-content:space-between; gap:10px; padding:11px 20px; border-top:1px solid #edf0ed; color:#919c93; background:#fbfcfb; font-size:8px; }
    .empty-state { min-height:250px; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:25px; text-align:center; }
    .empty-mark { width:39px; height:39px; display:grid; place-items:center; border-radius:11px; color:#6f8971; background:#eff4ef; font-size:19px; }
    .empty-state h2 { margin:12px 0 0; color:#405046; font:400 21px var(--serif); }
    .empty-state p { margin:6px 0 14px; color:#89958d; font-size:9px; }
    .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
    @media (max-width:620px) {
      .warranty-summary { gap:7px; }
      .warranty-summary article { gap:6px; padding:10px 8px; }
      .summary-icon { width:23px; height:23px; }
      .warranty-summary small { font-size:7px; letter-spacing:.3px; }
      .panel-header { padding:15px 13px 12px; }
      .warranty-row { gap:8px; padding:12px 13px; }
      .warranty-expiry { min-width:89px; }
    }
    @media (max-width:440px) {
      .page-heading { align-items:flex-start; flex-direction:column; }
      h1 { font-size:28px; }
      .warranty-note { display:none; }
      .warranty-expiry { min-width:78px; }
      .warranty-expiry strong { font-size:8px; }
      .panel-footer { padding:10px 13px; font-size:7px; }
    }
  `
})
export class WarrantiesComponent {
  protected readonly store = inject(HomebaseStore);
  protected readonly today = todayISO();
  protected readonly horizon = addDays(this.today, 30);
  protected readonly filter = signal<WarrantyFilter>('all');
  protected readonly allWarranties = computed(() =>
    [...this.store.database().warranties].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))
  );
  protected readonly activeCount = computed(() =>
    this.allWarranties().filter((item) => item.expiryDate >= this.today).length
  );
  protected readonly expiringCount = computed(() =>
    this.allWarranties().filter(
      (item) => item.expiryDate >= this.today && item.expiryDate <= this.horizon
    ).length
  );
  protected readonly expiredCount = computed(() =>
    this.allWarranties().filter((item) => item.expiryDate < this.today).length
  );
  protected readonly filteredWarranties = computed(() =>
    this.allWarranties().filter((warranty) => {
      switch (this.filter()) {
        case 'active':
          return warranty.expiryDate >= this.today;
        case 'expiring':
          return warranty.expiryDate >= this.today && warranty.expiryDate <= this.horizon;
        case 'expired':
          return warranty.expiryDate < this.today;
        case 'all':
          return true;
      }
    })
  );

  protected setFilter(event: Event): void {
    this.filter.set((event.target as HTMLSelectElement).value as WarrantyFilter);
  }

  protected statusClass(warranty: Warranty): string {
    if (warranty.expiryDate < this.today) return 'status-expired';
    if (warranty.expiryDate <= this.horizon) return 'status-expiring';
    return 'status-active';
  }

  protected statusMark(warranty: Warranty): string {
    return warranty.expiryDate < this.today ? '×' : warranty.expiryDate <= this.horizon ? '◷' : '✓';
  }

  protected statusLabel(warranty: Warranty): string {
    if (warranty.expiryDate < this.today) return 'Expired';
    const remaining = daysUntil(warranty.expiryDate, this.today);
    if (remaining === 0) return 'Expires today';
    if (remaining !== null && remaining <= 30) return `${remaining} days left`;
    return 'Active';
  }

  protected dateLabel(date: string): string {
    return formatDate(date);
  }
}
