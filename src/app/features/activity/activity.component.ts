import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { formatCurrency, formatDate } from '../../core/format';
import { DomainValidationError, HomebaseStore } from '../../core/homebase-store.service';
import { roundMoney } from '../../core/domain';
import { todayISO } from '../../core/domain';

type ActivityFilter = 'all' | 'repair' | 'maintenance';

@Component({
  selector: 'hb-activity',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-heading">
      <div>
        <p class="eyebrow">EVERY FIX, EVERY CHECK, KEPT IN CONTEXT</p>
        <h1>A history worth <em>keeping.</em></h1>
        <p class="intro">Repairs and completed care, connected to the assets they belong to.</p>
      </div>
      <button type="button" class="button button-primary" (click)="openRepair()"><span aria-hidden="true">＋</span> Record a repair</button>
    </section>

    <section class="activity-stats">
      <article><span class="stat-icon total-icon">$</span><div><small>TOTAL CARE COSTS</small><strong>{{ formatMoney(totalCost()) }}</strong></div></article>
      <article><span class="stat-icon repair-icon">↗</span><div><small>REPAIRS</small><strong>{{ repairCount() }}</strong></div></article>
      <article><span class="stat-icon maintenance-icon">↻</span><div><small>MAINTENANCE</small><strong>{{ maintenanceCount() }}</strong></div></article>
    </section>

    <section class="activity-panel">
      <header class="activity-header">
        <div><p class="eyebrow">A TIMELINE OF CARE</p><h2>Household activity</h2></div>
        <label class="filter-label"><span class="sr-only">Filter activity</span>
          <select [value]="filter()" (change)="setFilter($event)"><option value="all">All activity</option><option value="repair">Repairs</option><option value="maintenance">Maintenance</option></select>
        </label>
      </header>
      @if (filteredActivity().length) {
        <div class="timeline">
          @for (activity of filteredActivity(); track activity.id) {
            <article class="activity-row">
              <span class="timeline-mark" [class.repair]="activity.type === 'repair'">{{ activity.type === 'repair' ? '↗' : '↻' }}</span>
              <div class="activity-main">
                <div class="activity-title-line"><h3>{{ activity.description }}</h3><span class="type-tag" [class.repair-tag]="activity.type === 'repair'">{{ activity.type }}</span></div>
                <p>{{ store.assetById(activity.assetId)?.name ?? 'Unknown asset' }} <span>·</span> {{ dateLabel(activity.date) }}</p>
              </div>
              <strong class="cost">{{ formatMoney(activity.cost) }}</strong>
            </article>
          }
        </div>
        <footer class="activity-footer"><span>{{ filteredActivity().length }} records</span><span>Costs reflect amounts entered when activity was logged.</span></footer>
      } @else {
        <div class="empty-state">
          <span class="empty-mark">↗</span>
          @if (store.database().activities.length) { <h2>Nothing in this filter</h2><p>Choose another activity type to see more records.</p> }
          @else { <h2>A record of the care you give</h2><p>Log a repair or complete maintenance to start building an asset history.</p> }
          <button type="button" class="button button-primary" (click)="openRepair()">Record a repair</button>
        </div>
      }
    </section>

    @if (repairOpen()) {
      <div class="modal-backdrop" (click)="closeRepair()">
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="repair-title" (click)="$event.stopPropagation()">
          <header class="modal-head"><div><p class="eyebrow">KEEP A NOTE FOR LATER</p><h2 id="repair-title">Record a repair</h2></div><button type="button" class="icon-close" aria-label="Close form" (click)="closeRepair()">×</button></header>
          <form [formGroup]="form" (ngSubmit)="saveRepair()" novalidate>
            @if (formErrors().length) { <div class="form-errors" role="alert">@for (error of formErrors(); track error) { <p>{{ error }}</p> }</div> }
            <label class="field"><span>Asset <i>*</i></span><select formControlName="assetId"><option value="">Choose an asset</option>@for (asset of store.activeAssets(); track asset.id) { <option [value]="asset.id">{{ asset.name }}</option> }</select></label>
            <label class="field"><span>What was repaired? <i>*</i></span><textarea rows="3" formControlName="description" placeholder="Part replaced, issue resolved, or service received"></textarea></label>
            <div class="form-grid">
              <label class="field"><span>Repair date <i>*</i></span><input type="date" formControlName="date" /></label>
              <label class="field"><span>Total cost</span><span class="input-prefix"><i>$</i><input type="number" min="0" step="0.01" formControlName="cost" /></span></label>
            </div>
            <p class="form-hint">Add any amount you know; a cost of $0 is fine when this repair was covered.</p>
            <footer class="modal-actions"><button type="button" class="button button-quiet" (click)="closeRepair()">Cancel</button><button type="submit" class="button button-primary">Save repair</button></footer>
          </form>
        </section>
      </div>
    }
  `,
  styles: `
    :host { display:block; }
    .page-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; margin-bottom:25px; }
    .eyebrow { color:var(--muted); font-size:9px; font-weight:700; letter-spacing:1.15px; margin:0 0 8px; }
    h1 { margin:0; color:var(--ink); font:400 33px/1.2 var(--serif); letter-spacing:-.7px; }
    h1 em { color:#718b72; font-weight:400; }
    .intro { color:#79867e; font-size:11px; margin:8px 0 0; }
    .button { min-height:35px; display:inline-flex; align-items:center; justify-content:center; gap:7px; padding:0 13px; border:1px solid transparent; border-radius:6px; font:600 10px var(--sans); cursor:pointer; transition:.15s; }
    .button-primary { color:#fff; background:var(--green-dark); }
    .button-primary:hover { background:#294c35; }
    .button-primary > span { font-size:17px; font-weight:400; line-height:0; }
    .button-quiet { color:#66736a; background:white; border-color:#e1e6e1; }
    .activity-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-bottom:16px; }
    .activity-stats article { min-height:73px; display:flex; align-items:center; gap:11px; padding:13px 15px; border:1px solid var(--line); border-radius:8px; background:white; }
    .stat-icon { width:27px; height:27px; display:grid; place-items:center; border-radius:7px; font-size:12px; }
    .total-icon { color:#777092; background:#f1eff7; }
    .repair-icon { color:#777092; background:#f1eff7; }
    .maintenance-icon { color:#63836a; background:#edf4ed; }
    .activity-stats small, .activity-stats strong { display:block; }
    .activity-stats small { color:#89958d; font-size:8px; font-weight:700; letter-spacing:.8px; }
    .activity-stats strong { margin-top:4px; color:#425147; font:400 20px/1 var(--serif); }
    .activity-panel { overflow:hidden; border:1px solid var(--line); border-radius:9px; background:white; box-shadow:0 1px 2px #1e30240a; }
    .activity-header { display:flex; align-items:flex-end; justify-content:space-between; gap:12px; padding:18px 20px 14px; border-bottom:1px solid #edf0ed; }
    .activity-header .eyebrow { margin-bottom:4px; font-size:8px; }
    h2 { margin:0; color:#38473d; font:400 20px var(--serif); }
    .filter-label select { min-width:125px; height:31px; padding:0 25px 0 9px; border:1px solid #e5e9e5; border-radius:5px; background:#fbfcfb; color:#69766d; font:9px var(--sans); }
    .timeline { padding:0 20px; }
    .activity-row { display:flex; align-items:center; gap:12px; min-height:68px; padding:12px 0; border-bottom:1px solid #eff1ef; }
    .activity-row:last-child { border-bottom:0; }
    .timeline-mark { width:28px; height:28px; flex:0 0 28px; display:grid; place-items:center; border-radius:8px; color:#66876b; background:#edf4ed; font-size:12px; }
    .timeline-mark.repair { color:#7a7194; background:#f2eff7; }
    .activity-main { min-width:0; flex:1; }
    .activity-title-line { display:flex; align-items:center; gap:8px; }
    .activity-title-line h3 { margin:0; overflow:hidden; color:#435147; font-size:10px; font-weight:600; text-overflow:ellipsis; white-space:nowrap; }
    .type-tag { padding:3px 6px; border-radius:9px; color:#63836a; background:#eff5ef; font-size:7px; text-transform:capitalize; }
    .type-tag.repair-tag { color:#777092; background:#f2eff7; }
    .activity-main p { margin:5px 0 0; overflow:hidden; color:#859087; font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
    .activity-main p span { padding:0 3px; color:#bdc5be; }
    .cost { color:#57675b; font-size:10px; font-weight:600; white-space:nowrap; }
    .activity-footer { display:flex; justify-content:space-between; gap:10px; padding:11px 20px; border-top:1px solid #edf0ed; color:#919c93; background:#fbfcfb; font-size:8px; }
    .empty-state { min-height:260px; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:28px; text-align:center; }
    .empty-mark { width:39px; height:39px; display:grid; place-items:center; border-radius:11px; color:#6f8971; background:#eff4ef; font-size:19px; }
    .empty-state h2 { margin:12px 0 0; color:#405046; font:400 21px var(--serif); }
    .empty-state p { margin:6px 0 14px; color:#89958d; font-size:9px; }
    .modal-backdrop { position:fixed; z-index:10; inset:0; display:grid; place-items:center; padding:18px; background:#13201972; backdrop-filter:blur(2px); }
    .modal { width:min(475px,100%); max-height:90vh; overflow:auto; border:1px solid #e6ebe6; border-radius:10px; background:#fff; box-shadow:0 22px 65px #101c1540; }
    .modal-head { display:flex; justify-content:space-between; align-items:flex-start; padding:21px 22px 15px; border-bottom:1px solid #eef0ed; }
    .modal-head .eyebrow { margin-bottom:5px; font-size:8px; }
    .modal-head h2 { margin:0; color:#34443a; font:400 23px/1.2 var(--serif); }
    .icon-close { width:27px; height:27px; border:0; border-radius:5px; background:#f3f5f2; color:#69766d; font:400 20px/1 var(--sans); cursor:pointer; }
    .modal form { display:grid; gap:13px; padding:17px 22px 20px; }
    .form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
    .field { display:flex; flex-direction:column; gap:6px; min-width:0; }
    .field > span:first-child { color:#66736a; font-size:9px; font-weight:600; }
    .field > span:first-child i { color:#b2694f; font-style:normal; }
    .field input, .field select, .field textarea { width:100%; min-width:0; min-height:34px; padding:8px 9px; border:1px solid #e1e7e1; border-radius:5px; outline:0; color:#526055; background:#fcfdfc; font:10px var(--sans); }
    .field textarea { resize:vertical; line-height:1.5; }
    .field input:focus, .field select:focus, .field textarea:focus { border-color:#9bb39c; box-shadow:0 0 0 2px #dceade; }
    .input-prefix { position:relative; }
    .input-prefix i { position:absolute; z-index:1; left:10px; top:10px; color:#87948b; font-size:10px; font-style:normal; }
    .input-prefix input { padding-left:22px; }
    .form-hint { margin:-5px 0 0; color:#919c93; font-size:8px; line-height:1.45; }
    .form-errors { padding:9px 11px; border:1px solid #f0d7cc; border-radius:6px; color:#945443; background:#fff7f3; font-size:9px; }
    .form-errors p { margin:2px 0; }
    .modal-actions { display:flex; justify-content:flex-end; gap:8px; margin:4px -22px -20px; padding:14px 22px 0; border-top:1px solid #eef0ed; }
    .sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
    @media (max-width:620px) {
      .activity-stats { gap:7px; }
      .activity-stats article { gap:6px; padding:10px 8px; }
      .stat-icon { width:23px; height:23px; }
      .activity-stats small { font-size:7px; letter-spacing:.3px; }
      .activity-header { padding:15px 13px 12px; }
      .timeline { padding:0 13px; }
      .activity-footer { padding:10px 13px; font-size:7px; }
    }
    @media (max-width:440px) {
      .page-heading { align-items:flex-start; flex-direction:column; }
      h1 { font-size:28px; }
      .activity-footer > span:last-child { max-width:145px; text-align:right; }
      .modal-backdrop { padding:10px; }
      .modal-head, .modal form { padding-left:16px; padding-right:16px; }
      .modal-actions { margin-left:-16px; margin-right:-16px; padding-left:16px; padding-right:16px; }
    }
  `
})
export class ActivityComponent {
  protected readonly store = inject(HomebaseStore);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly today = todayISO();
  protected readonly filter = signal<ActivityFilter>('all');
  protected readonly repairOpen = signal(false);
  protected readonly formErrors = signal<string[]>([]);
  protected readonly filteredActivity = computed(() =>
    this.store.activities().filter((item) => this.filter() === 'all' || item.type === this.filter())
  );
  protected readonly totalCost = computed(() =>
    roundMoney(this.store.database().activities.reduce((sum, item) => sum + item.cost, 0))
  );
  protected readonly repairCount = computed(() =>
    this.store.database().activities.filter((item) => item.type === 'repair').length
  );
  protected readonly maintenanceCount = computed(() =>
    this.store.database().activities.filter((item) => item.type === 'maintenance').length
  );
  protected readonly formatMoney = formatCurrency;
  protected readonly form = this.fb.group({
    assetId: ['', Validators.required],
    date: [this.today, Validators.required],
    description: ['', Validators.required],
    cost: [0, [Validators.min(0)]]
  });

  protected openRepair(): void {
    this.formErrors.set([]);
    this.form.reset({ assetId: '', date: this.today, description: '', cost: 0 });
    this.repairOpen.set(true);
  }

  protected closeRepair(): void {
    this.repairOpen.set(false);
    this.formErrors.set([]);
  }

  protected saveRepair(): void {
    this.formErrors.set([]);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.formErrors.set([
        ...(this.form.controls.assetId.invalid ? ['Choose an asset for this repair.'] : []),
        ...(this.form.controls.description.invalid ? ['Describe the repair.'] : []),
        ...(this.form.controls.date.invalid ? ['Choose a valid repair date.'] : []),
        ...(this.form.controls.cost.invalid ? ['Cost must be zero or more.'] : [])
      ]);
      return;
    }
    try {
      const saved = this.store.addRepair(this.form.getRawValue());
      this.repairOpen.set(false);
      this.store.notify(`Repair recorded for ${this.store.assetById(saved.assetId)?.name ?? 'asset'}.`);
    } catch (error) {
      this.formErrors.set(error instanceof DomainValidationError ? error.errors : ['The repair could not be saved.']);
    }
  }

  protected setFilter(event: Event): void {
    this.filter.set((event.target as HTMLSelectElement).value as ActivityFilter);
  }

  protected dateLabel(date: string): string {
    return formatDate(date);
  }
}
