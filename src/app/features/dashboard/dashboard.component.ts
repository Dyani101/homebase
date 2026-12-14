import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { addDays, todayISO } from '../../core/domain';
import { formatCurrency, formatDate } from '../../core/format';
import { HomebaseStore } from '../../core/homebase-store.service';

@Component({
  selector: 'hb-dashboard',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-heading">
      <div>
        <p class="eyebrow">{{ todayLabel }}</p>
        <h1>A little more <em>in order.</em></h1>
        <p class="intro">Your home, its upkeep, and everything worth keeping track of.</p>
      </div>
      <a routerLink="/assets" class="button button-primary"><span aria-hidden="true">＋</span> Add an asset</a>
    </section>

    <section class="metric-grid" aria-label="Household overview">
      <article class="metric-card">
        <div class="metric-top"><span class="metric-icon green">⌂</span><span class="metric-caption">REGISTERED</span></div>
        <strong class="metric-value">{{ store.dashboard().assetCount }}</strong>
        <div class="metric-foot"><span>household assets</span><a routerLink="/assets">View all <span aria-hidden="true">↗</span></a></div>
      </article>
      <article class="metric-card">
        <div class="metric-top"><span class="metric-icon amber">◷</span><span class="metric-caption">NEEDS A LOOK</span></div>
        <strong class="metric-value">{{ store.dashboard().overdueMaintenanceCount + store.dashboard().expiringWarrantyCount }}</strong>
        <div class="metric-foot"><span>items to keep an eye on</span><a routerLink="/maintenance">Review <span aria-hidden="true">↗</span></a></div>
      </article>
      <article class="metric-card">
        <div class="metric-top"><span class="metric-icon blue">↻</span><span class="metric-caption">NEXT 30 DAYS</span></div>
        <strong class="metric-value">{{ store.dashboard().upcomingMaintenanceCount }}</strong>
        <div class="metric-foot"><span>maintenance tasks due</span><a routerLink="/maintenance">See schedule <span aria-hidden="true">↗</span></a></div>
      </article>
      <article class="metric-card">
        <div class="metric-top"><span class="metric-icon lilac">$</span><span class="metric-caption">LIFETIME CARE</span></div>
        <strong class="metric-value currency">{{ formatMoney(store.dashboard().totalMaintenanceCosts) }}</strong>
        <div class="metric-foot"><span>repairs &amp; maintenance</span><a routerLink="/activity">View history <span aria-hidden="true">↗</span></a></div>
      </article>
    </section>

    <div class="dashboard-grid">
      <section class="panel category-panel">
        <header class="panel-heading">
          <div><p class="eyebrow">WHAT YOU OWN</p><h2>Assets by category</h2></div>
          <a class="text-link" routerLink="/assets">All assets <span aria-hidden="true">→</span></a>
        </header>
        @if (store.dashboard().categoryCounts.length) {
          <div class="category-list">
            @for (item of store.dashboard().categoryCounts; track item.category) {
              <div class="category-row">
                <div class="category-label"><span class="category-dot" [class]="categoryClass(item.category)"></span><span>{{ item.category }}</span><strong>{{ item.count }}</strong></div>
                <div class="bar-track"><span [class]="categoryClass(item.category)" [style.width.%]="categoryWidth(item.count)"></span></div>
              </div>
            }
          </div>
          <div class="category-total"><span>{{ store.dashboard().assetCount }} active assets</span><span>Across {{ store.dashboard().categoryCounts.length }} categories</span></div>
        } @else {
          <div class="empty-state compact"><span class="empty-mark">⌂</span><strong>Your inventory starts here</strong><p>Add an asset to see your household at a glance.</p><a routerLink="/assets" class="text-link">Add your first asset <span aria-hidden="true">→</span></a></div>
        }
      </section>

      <section class="panel attention-panel">
        <header class="panel-heading">
          <div><p class="eyebrow">A GENTLE NUDGE</p><h2>Worth a look</h2></div>
          @if (store.dashboard().attentionItems.length) {
            <span class="attention-count">{{ store.dashboard().attentionItems.length }}</span>
          }
        </header>
        @if (store.dashboard().attentionItems.length) {
          <div class="attention-list">
            @for (item of store.dashboard().attentionItems.slice(0, 4); track item.id) {
              <a class="attention-item" [routerLink]="item.href">
                <span class="attention-symbol" aria-hidden="true">!</span>
                <span class="attention-copy"><strong>{{ item.label }}</strong><small>{{ item.detail }}</small></span>
                <span class="attention-arrow" aria-hidden="true">↗</span>
              </a>
            }
          </div>
          @if (store.dashboard().attentionItems.length > 4) {
            <a class="attention-more" routerLink="/maintenance">See all {{ store.dashboard().attentionItems.length }} items <span aria-hidden="true">→</span></a>
          }
        } @else {
          <div class="all-clear"><span aria-hidden="true">✓</span><strong>All caught up</strong><p>No overdue tasks or warranties expiring soon.</p></div>
        }
      </section>
    </div>

    <div class="dashboard-grid lower-grid">
      <section class="panel schedule-panel">
        <header class="panel-heading">
          <div><p class="eyebrow">KEEP THINGS RUNNING</p><h2>Coming up</h2></div>
          <a class="text-link" routerLink="/maintenance">Full schedule <span aria-hidden="true">→</span></a>
        </header>
        @if (nearTermTasks().length) {
          <div class="schedule-list">
            @for (task of nearTermTasks().slice(0, 4); track task.id) {
              <div class="schedule-row">
                <span class="calendar-date" [class.overdue]="task.dueDate < today"><small>{{ dateMonth(task.dueDate) }}</small><strong>{{ dateDay(task.dueDate) }}</strong></span>
                <span class="schedule-copy"><strong>{{ task.title }}</strong><small>{{ store.assetById(task.assetId)?.name ?? 'Unknown asset' }}</small></span>
                <span class="priority-pill" [class]="'priority-' + task.priority">{{ task.priority }}</span>
              </div>
            }
          </div>
        } @else {
          <div class="empty-state compact"><span class="empty-mark">↻</span><strong>A quieter month ahead</strong><p>No maintenance is due in the next 30 days.</p><a routerLink="/maintenance" class="text-link">Plan a task <span aria-hidden="true">→</span></a></div>
        }
      </section>
      <section class="panel recent-panel">
        <header class="panel-heading">
          <div><p class="eyebrow">RECENTLY LOOKED AFTER</p><h2>Recent activity</h2></div>
          <a class="text-link" routerLink="/activity">View all <span aria-hidden="true">→</span></a>
        </header>
        @if (store.dashboard().recentActivity.length) {
          <div class="recent-list">
            @for (activity of store.dashboard().recentActivity; track activity.id) {
              <div class="recent-row">
                <span class="activity-mark" [class.repair]="activity.type === 'repair'">{{ activity.type === 'repair' ? '↗' : '↻' }}</span>
                <span class="recent-copy"><strong>{{ activity.description }}</strong><small>{{ store.assetById(activity.assetId)?.name ?? 'Unknown asset' }} · {{ displayDate(activity.date) }}</small></span>
                <span class="recent-cost">{{ formatMoney(activity.cost) }}</span>
              </div>
            }
          </div>
        } @else {
          <div class="empty-state compact"><span class="empty-mark">↗</span><strong>Your home’s story starts here</strong><p>Log a repair or completed task to build an asset history.</p><a routerLink="/activity" class="text-link">Record activity <span aria-hidden="true">→</span></a></div>
        }
      </section>
    </div>
  `,
  styles: `
    .page-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; margin-bottom:27px; }
    .eyebrow { color:var(--muted); font-size:9px; font-weight:700; letter-spacing:1.15px; margin:0 0 8px; }
    h1 { margin:0; color:var(--ink); font:400 33px/1.2 var(--serif); letter-spacing:-.7px; }
    h1 em { color:#718b72; font-weight:400; }
    .intro { color:#79867e; font-size:11px; margin:8px 0 0; }
    .button { min-height:36px; display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:0 14px; border:1px solid transparent; border-radius:6px; font:600 10px var(--sans); text-decoration:none; transition:.15s; }
    .button-primary { color:#fff; background:var(--green-dark); box-shadow:0 2px 3px #16251b1c; }
    .button-primary:hover { background:#294c35; transform:translateY(-1px); }
    .button-primary span { font-size:17px; font-weight:400; line-height:0; }
    .metric-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:17px; }
    .metric-card, .panel { border:1px solid var(--line); border-radius:9px; background:#fff; box-shadow:0 1px 2px #1e30240a; }
    .metric-card { min-height:126px; padding:16px 17px 14px; }
    .metric-top { display:flex; align-items:center; gap:8px; }
    .metric-icon { width:24px; height:24px; display:grid; place-items:center; border-radius:6px; font-size:14px; }
    .metric-icon.green { color:#557b5a; background:#edf4ed; }
    .metric-icon.amber { color:#a5793e; background:#fbf2e5; }
    .metric-icon.blue { color:#5f8397; background:#edf4f7; }
    .metric-icon.lilac { color:#777092; background:#f1eff7; font:600 12px var(--sans); }
    .metric-caption { color:#89958d; font-size:8px; letter-spacing:.9px; font-weight:700; }
    .metric-value { display:block; margin-top:11px; color:var(--ink); font:400 27px/1 var(--serif); letter-spacing:-.4px; }
    .metric-value.currency { font-size:24px; }
    .metric-foot { display:flex; justify-content:space-between; align-items:center; margin-top:9px; gap:5px; color:#8a958e; font-size:9px; }
    .metric-foot a, .text-link { color:#55795b; font-size:9px; font-weight:600; text-decoration:none; white-space:nowrap; }
    .metric-foot a:hover, .text-link:hover { color:#2e5938; }
    .dashboard-grid { display:grid; grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr); gap:15px; margin-bottom:15px; }
    .panel { min-width:0; padding:18px 19px 16px; }
    .panel-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
    .panel-heading .eyebrow { margin-bottom:5px; font-size:8px; }
    h2 { margin:0; font:400 19px/1.25 var(--serif); letter-spacing:-.2px; color:var(--ink); }
    .panel-heading > .text-link { margin-top:5px; }
    .category-list { margin-top:19px; display:grid; gap:15px; }
    .category-row { display:grid; gap:6px; }
    .category-label { display:flex; align-items:center; gap:7px; color:#5c6960; font-size:10px; }
    .category-label strong { margin-left:auto; color:#435149; font-size:10px; font-weight:600; }
    .category-dot { width:7px; height:7px; border-radius:50%; background:#78977a; }
    .bar-track { height:4px; border-radius:8px; background:#eff2ee; overflow:hidden; }
    .bar-track span { display:block; height:100%; min-width:4px; border-radius:8px; background:#769878; }
    .category-dot.cat-1, .bar-track .cat-1 { background:#738e75; }
    .category-dot.cat-2, .bar-track .cat-2 { background:#93a9b5; }
    .category-dot.cat-3, .bar-track .cat-3 { background:#bb9b76; }
    .category-dot.cat-4, .bar-track .cat-4 { background:#9d96b3; }
    .category-dot.cat-5, .bar-track .cat-5 { background:#8ea692; }
    .category-dot.cat-6, .bar-track .cat-6 { background:#c0a376; }
    .category-total { display:flex; justify-content:space-between; border-top:1px solid #eef0ed; padding-top:11px; margin-top:17px; color:#89948c; font-size:9px; }
    .attention-count { display:grid; place-items:center; width:20px; height:20px; border-radius:50%; color:#90662d; background:#fbf1de; font-size:9px; font-weight:700; }
    .attention-list { margin:12px -4px 0; }
    .attention-item { display:flex; align-items:center; gap:10px; padding:9px 5px; border-top:1px solid #f0f2ef; color:inherit; text-decoration:none; }
    .attention-item:first-child { border-top:0; }
    .attention-item:hover { background:#fafbf9; }
    .attention-symbol { flex:0 0 19px; height:19px; display:grid; place-items:center; color:#9a733d; border-radius:50%; background:#faf1e3; font-size:10px; font-weight:700; }
    .attention-copy { min-width:0; flex:1; }
    .attention-copy strong, .attention-copy small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .attention-copy strong { color:#46544a; font-size:10px; font-weight:600; }
    .attention-copy small { margin-top:3px; color:#8b968e; font-size:9px; }
    .attention-arrow { color:#9aa59d; font-size:11px; }
    .attention-more { display:block; margin:9px 5px 0; color:#69816a; font-size:9px; font-weight:600; text-decoration:none; }
    .all-clear { display:flex; min-height:139px; flex-direction:column; justify-content:center; align-items:center; text-align:center; }
    .all-clear > span { width:27px; height:27px; display:grid; place-items:center; border-radius:50%; color:#648268; background:#edf4ed; font-size:13px; }
    .all-clear strong { margin-top:9px; color:#4a594e; font:400 16px var(--serif); }
    .all-clear p { color:#89948c; font-size:9px; margin:5px 0 0; }
    .schedule-list, .recent-list { margin-top:12px; }
    .schedule-row, .recent-row { display:flex; align-items:center; gap:10px; padding:9px 0; border-top:1px solid #f0f2ef; }
    .schedule-row:first-child, .recent-row:first-child { border-top:0; }
    .calendar-date { width:31px; height:35px; flex:0 0 31px; display:flex; flex-direction:column; align-items:center; justify-content:center; border:1px solid #e8ede8; border-radius:5px; background:#fafcf9; color:#536c57; }
    .calendar-date.overdue { color:#a2664e; border-color:#f0dfd6; background:#fff8f4; }
    .calendar-date small { font-size:7px; text-transform:uppercase; }
    .calendar-date strong { margin-top:2px; font-size:12px; font-weight:600; line-height:1; }
    .schedule-copy, .recent-copy { min-width:0; flex:1; }
    .schedule-copy strong, .schedule-copy small, .recent-copy strong, .recent-copy small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .schedule-copy strong, .recent-copy strong { color:#49574d; font-size:10px; font-weight:600; }
    .schedule-copy small, .recent-copy small { margin-top:4px; color:#89948c; font-size:9px; }
    .priority-pill { padding:4px 7px; border-radius:12px; color:#777e77; background:#f1f3f0; font-size:8px; text-transform:capitalize; }
    .priority-high { color:#9c654f; background:#fbefea; }
    .priority-medium { color:#96703a; background:#f8f2e7; }
    .activity-mark { width:21px; height:21px; flex:0 0 21px; display:grid; place-items:center; border-radius:6px; color:#64866a; background:#edf4ed; font-size:11px; }
    .activity-mark.repair { color:#7a7194; background:#f2eff7; }
    .recent-cost { color:#536157; font-size:9px; font-weight:600; white-space:nowrap; }
    .empty-state { text-align:center; }
    .empty-state.compact { min-height:157px; display:flex; flex-direction:column; justify-content:center; align-items:center; }
    .empty-mark { width:27px; height:27px; display:grid; place-items:center; border-radius:7px; color:#6f8971; background:#eff4ef; font-size:15px; }
    .empty-state strong { margin-top:8px; color:#526055; font:400 15px var(--serif); }
    .empty-state p { margin:4px 0 8px; color:#8a968e; font-size:9px; }
    @media (max-width:1050px) {
      .metric-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
      .metric-card { min-height:119px; }
    }
    @media (max-width:760px) {
      .dashboard-grid { grid-template-columns:1fr; }
    }
    @media (max-width:520px) {
      .page-heading { align-items:flex-start; }
      h1 { font-size:28px; }
      .intro { max-width:270px; line-height:1.55; }
      .button { padding:0 10px; font-size:9px; }
      .metric-grid { gap:9px; }
      .metric-card { padding:13px 12px; min-height:114px; }
      .metric-value { font-size:24px; }
      .metric-value.currency { font-size:20px; }
      .metric-foot { font-size:8px; }
      .panel { padding:16px 14px; }
    }
  `
})
export class DashboardComponent {
  protected readonly store = inject(HomebaseStore);
  protected readonly formatMoney = formatCurrency;
  protected readonly today = todayISO();
  protected readonly todayLabel = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(new Date()).toUpperCase();
  protected readonly nearTermTasks = computed(() => {
    const horizon = addDays(this.today, 30);
    return this.store.upcomingTasks().filter((task) => task.dueDate <= horizon);
  });
  private readonly categoryOrder = ['Appliances', 'Electronics', 'Furniture', 'Home systems', 'Outdoor', 'Vehicles'];

  protected categoryClass(category: string): string {
    const index = this.categoryOrder.indexOf(category);
    return `cat-${index < 0 ? 6 : index + 1}`;
  }

  protected categoryWidth(count: number): number {
    return this.store.dashboard().assetCount > 0
      ? (count / this.store.dashboard().assetCount) * 100
      : 0;
  }

  protected displayDate(date: string): string {
    return formatDate(date);
  }

  protected dateMonth(date: string): string {
    return new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(`${date}T00:00:00`));
  }

  protected dateDay(date: string): string {
    return date.slice(8, 10);
  }
}
