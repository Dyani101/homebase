import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { addDays, getTaskFrequencyLabel, todayISO } from '../../core/domain';
import { formatCurrency, formatDate } from '../../core/format';
import { DomainValidationError, HomebaseStore } from '../../core/homebase-store.service';
import {
  MaintenanceFrequency,
  MaintenancePriority,
  MaintenanceTask
} from '../../core/models';

type TaskView = 'upcoming' | 'completed';

@Component({
  selector: 'hb-maintenance',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-heading">
      <div>
        <p class="eyebrow">CARE THAT KEEPS A HOME GOING</p>
        <h1>Small things, <em>well timed.</em></h1>
        <p class="intro">A living schedule for the work that keeps your things working.</p>
      </div>
      <button type="button" class="button button-primary" (click)="openCreate()"><span aria-hidden="true">＋</span> Schedule maintenance</button>
    </section>

    <section class="maintenance-summary">
      <article><span class="summary-icon late">!</span><div><small>OVERDUE</small><strong>{{ overdueCount() }}</strong></div></article>
      <article><span class="summary-icon soon">◷</span><div><small>NEXT 30 DAYS</small><strong>{{ upcomingCount() }}</strong></div></article>
      <article><span class="summary-icon done">✓</span><div><small>COMPLETED</small><strong>{{ completedCount() }}</strong></div></article>
    </section>

    <section class="tasks-panel">
      <header class="tasks-header">
        <div><p class="eyebrow">YOUR MAINTENANCE PLAN</p><h2>Tasks</h2></div>
        <div class="view-tabs" role="tablist" aria-label="Maintenance tasks">
          <button type="button" role="tab" [attr.aria-selected]="view() === 'upcoming'" [class.active]="view() === 'upcoming'" (click)="view.set('upcoming')">Upcoming <span>{{ store.upcomingTasks().length }}</span></button>
          <button type="button" role="tab" [attr.aria-selected]="view() === 'completed'" [class.active]="view() === 'completed'" (click)="view.set('completed')">Completed <span>{{ completedCount() }}</span></button>
        </div>
      </header>

      @if (view() === 'upcoming') {
        @if (store.upcomingTasks().length) {
          <div class="task-list">
            @for (task of store.upcomingTasks(); track task.id) {
              <article class="task-row" [class.task-overdue]="task.dueDate < today">
                <span class="task-check" [class.late-check]="task.dueDate < today" aria-hidden="true">{{ task.dueDate < today ? '!' : '↻' }}</span>
                <div class="task-main">
                  <div class="task-title-line"><h3>{{ task.title }}</h3><span class="priority-pill" [class]="'priority-' + task.priority">{{ task.priority }}</span></div>
                  <p>{{ store.assetById(task.assetId)?.name ?? 'Unknown asset' }} <span>·</span> {{ task.description || frequencyLabel(task.frequency) }}</p>
                  <div class="task-tags"><span class="due-tag" [class.overdue-tag]="task.dueDate < today">{{ task.dueDate < today ? 'Overdue · ' : 'Due ' }}{{ displayDate(task.dueDate) }}</span><span class="repeat-tag"><i aria-hidden="true">↻</i>{{ frequencyLabel(task.frequency) }}</span></div>
                </div>
                <button type="button" class="button button-complete" (click)="openComplete(task)">Mark complete <span aria-hidden="true">✓</span></button>
              </article>
            }
          </div>
        } @else {
          <div class="empty-state"><span class="empty-mark">↻</span><h2>Nothing on the schedule</h2><p>You can add a one-off reminder or set up a recurring routine.</p><button type="button" class="button button-primary" (click)="openCreate()">Schedule your first task</button></div>
        }
      } @else {
        @if (completedTasks().length) {
          <div class="task-list completed-list">
            @for (task of completedTasks(); track task.id) {
              @for (occurrence of task.occurrences.slice().reverse(); track occurrence.id) {
                <article class="task-row complete-row">
                  <span class="task-check complete-check" aria-hidden="true">✓</span>
                  <div class="task-main">
                    <div class="task-title-line"><h3>{{ task.title }}</h3><span class="priority-pill">{{ frequencyLabel(task.frequency) }}</span></div>
                    <p>{{ store.assetById(task.assetId)?.name ?? 'Unknown asset' }} <span>·</span> Completed {{ displayDate(occurrence.completedDate) }}</p>
                    @if (occurrence.notes) { <div class="occurrence-note">{{ occurrence.notes }}</div> }
                  </div>
                  <span class="occurrence-cost">{{ formatMoney(occurrence.cost) }}</span>
                </article>
              }
            }
          </div>
        } @else {
          <div class="empty-state"><span class="empty-mark">✓</span><h2>Good work starts with a first check</h2><p>Completed maintenance will appear here with its date, notes, and cost.</p><button type="button" class="button button-quiet" (click)="view.set('upcoming')">View upcoming tasks</button></div>
        }
      }
    </section>

    @if (createOpen()) {
      <div class="modal-backdrop" (click)="closeCreate()">
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="create-title" (click)="$event.stopPropagation()">
          <header class="modal-head"><div><p class="eyebrow">MAKE A LITTLE PLAN</p><h2 id="create-title">Schedule maintenance</h2></div><button type="button" class="icon-close" aria-label="Close form" (click)="closeCreate()">×</button></header>
          <form [formGroup]="createForm" (ngSubmit)="saveTask()" novalidate>
            @if (formErrors().length) { <div class="form-errors" role="alert">@for (error of formErrors(); track error) { <p>{{ error }}</p> }</div> }
            <label class="field"><span>Asset <i>*</i></span><select formControlName="assetId"><option value="">Choose an asset</option>@for (asset of store.activeAssets(); track asset.id) { <option [value]="asset.id">{{ asset.name }}</option> }</select></label>
            <label class="field"><span>Task name <i>*</i></span><input formControlName="title" placeholder="e.g. Clean the washer filter" /></label>
            <label class="field"><span>What needs doing?</span><textarea rows="2" formControlName="description" placeholder="A short note to your future self"></textarea></label>
            <div class="form-grid">
              <label class="field"><span>First due date <i>*</i></span><input type="date" formControlName="dueDate" /></label>
              <label class="field"><span>Repeat</span><select formControlName="frequency"><option value="once">Just once</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option><option value="quarterly">Every 3 months</option><option value="yearly">Every year</option></select></label>
              <label class="field"><span>Priority</span><select formControlName="priority"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
            </div>
            <footer class="modal-actions"><button type="button" class="button button-quiet" (click)="closeCreate()">Cancel</button><button type="submit" class="button button-primary">Add to schedule</button></footer>
          </form>
        </section>
      </div>
    }

    @if (completingTask(); as task) {
      <div class="modal-backdrop" (click)="closeComplete()">
        <section class="modal complete-modal" role="dialog" aria-modal="true" aria-labelledby="complete-title" (click)="$event.stopPropagation()">
          <header class="modal-head"><div><p class="eyebrow">CLOSE THIS LOOP</p><h2 id="complete-title">Complete task</h2><p class="modal-subtitle">{{ task.title }} · {{ store.assetById(task.assetId)?.name }}</p></div><button type="button" class="icon-close" aria-label="Close form" (click)="closeComplete()">×</button></header>
          <form [formGroup]="completeForm" (ngSubmit)="completeTask()" novalidate>
            @if (formErrors().length) { <div class="form-errors" role="alert">@for (error of formErrors(); track error) { <p>{{ error }}</p> }</div> }
            <label class="field"><span>Completed on <i>*</i></span><input type="date" formControlName="completedDate" /></label>
            <label class="field"><span>What was done?</span><textarea rows="3" formControlName="notes" placeholder="Optional notes for the asset's history"></textarea></label>
            <label class="field"><span>Cost</span><span class="input-prefix"><i>$</i><input type="number" min="0" step="0.01" formControlName="cost" /></span></label>
            @if (task.frequency !== 'once') { <p class="recurrence-note"><span aria-hidden="true">↻</span> This task will return on its next scheduled date. Earlier missed dates won't be recreated.</p> }
            <footer class="modal-actions"><button type="button" class="button button-quiet" (click)="closeComplete()">Cancel</button><button type="submit" class="button button-primary">Save completion</button></footer>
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
    .button-quiet:hover { border-color:#b9c9b9; background:#f4f8f3; color:#48694e; }
    .maintenance-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-bottom:17px; }
    .maintenance-summary article { min-height:71px; display:flex; align-items:center; gap:11px; padding:12px 15px; border:1px solid var(--line); border-radius:8px; background:white; }
    .summary-icon { width:27px; height:27px; display:grid; place-items:center; border-radius:7px; font-size:12px; }
    .summary-icon.late { color:#a06652; background:#fbefea; }
    .summary-icon.soon { color:#9c7948; background:#faf3e6; }
    .summary-icon.done { color:#64836a; background:#edf4ed; }
    .maintenance-summary small, .maintenance-summary strong { display:block; }
    .maintenance-summary small { color:#89958d; font-size:8px; font-weight:700; letter-spacing:.8px; }
    .maintenance-summary strong { margin-top:4px; color:#425147; font:400 20px/1 var(--serif); }
    .tasks-panel { border:1px solid var(--line); border-radius:9px; background:white; box-shadow:0 1px 2px #1e30240a; }
    .tasks-header { display:flex; align-items:flex-end; justify-content:space-between; gap:15px; padding:18px 20px 14px; border-bottom:1px solid #edf0ed; }
    .tasks-header .eyebrow { margin-bottom:4px; font-size:8px; }
    .tasks-header h2 { margin:0; color:#38473d; font:400 20px var(--serif); }
    .view-tabs { display:flex; gap:3px; padding:3px; border-radius:6px; background:#f4f6f3; }
    .view-tabs button { display:flex; align-items:center; gap:6px; padding:6px 9px; border:0; border-radius:4px; color:#839087; background:transparent; font:550 9px var(--sans); cursor:pointer; }
    .view-tabs button.active { color:#4e6d53; background:white; box-shadow:0 1px 3px #25322814; }
    .view-tabs button span { min-width:16px; height:16px; display:grid; place-items:center; border-radius:9px; background:#eef1ed; font-size:8px; }
    .task-list { padding:0 20px; }
    .task-row { display:flex; align-items:center; gap:12px; min-height:83px; padding:13px 0; border-bottom:1px solid #eff1ef; }
    .task-row:last-child { border-bottom:0; }
    .task-overdue { background:linear-gradient(90deg,#fffaf7 0%,#fff 70%); }
    .task-check { width:29px; height:29px; flex:0 0 29px; display:grid; place-items:center; border:1px solid #e6ece5; border-radius:8px; color:#769178; background:#f5f8f4; font-size:13px; }
    .late-check { color:#a16c53; border-color:#f0dfd6; background:#fff6f1; font-weight:700; }
    .task-main { min-width:0; flex:1; }
    .task-title-line { display:flex; align-items:center; gap:8px; }
    .task-title-line h3 { margin:0; overflow:hidden; color:#435147; font-size:11px; font-weight:600; text-overflow:ellipsis; white-space:nowrap; }
    .priority-pill { padding:3px 6px; border-radius:10px; color:#778078; background:#f1f3f0; font-size:8px; text-transform:capitalize; white-space:nowrap; }
    .priority-high { color:#9a634e; background:#fbefea; }
    .priority-medium { color:#90703f; background:#f8f2e7; }
    .task-main > p { margin:5px 0 7px; overflow:hidden; color:#839087; font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
    .task-main > p span { padding:0 3px; color:#b8c0b9; }
    .task-tags { display:flex; align-items:center; gap:10px; }
    .due-tag { color:#627e66; font-size:8px; }
    .overdue-tag { color:#a66049; font-weight:600; }
    .repeat-tag { display:flex; align-items:center; gap:4px; color:#929d94; font-size:8px; }
    .repeat-tag i { font-size:11px; font-style:normal; }
    .button-complete { min-height:29px; padding:0 9px; border-color:#dfe8df; color:#5f7c64; background:#f8fbf7; font-size:8px; white-space:nowrap; }
    .button-complete:hover { border-color:#b8cbb9; background:#edf5ed; }
    .button-complete span { font-size:11px; }
    .complete-check { color:#5f8065; border-color:#dce9dc; background:#eff6ef; }
    .complete-row .task-main > p { margin-bottom:0; }
    .occurrence-note { margin-top:6px; color:#839087; font-size:9px; line-height:1.4; }
    .occurrence-cost { color:#5b6d5f; font-size:10px; font-weight:600; white-space:nowrap; }
    .empty-state { min-height:257px; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:30px; text-align:center; }
    .empty-mark { width:39px; height:39px; display:grid; place-items:center; border-radius:11px; color:#6f8971; background:#eff4ef; font-size:18px; }
    .empty-state h2 { margin:12px 0 0; color:#405046; font:400 21px var(--serif); }
    .empty-state p { margin:6px 0 14px; color:#89958d; font-size:9px; }
    .modal-backdrop { position:fixed; z-index:10; inset:0; display:grid; place-items:center; padding:18px; background:#13201972; backdrop-filter:blur(2px); }
    .modal { width:min(510px,100%); max-height:90vh; overflow:auto; border:1px solid #e6ebe6; border-radius:10px; background:#fff; box-shadow:0 22px 65px #101c1540; }
    .modal-head { display:flex; justify-content:space-between; align-items:flex-start; padding:21px 22px 15px; border-bottom:1px solid #eef0ed; }
    .modal-head .eyebrow { margin-bottom:5px; font-size:8px; }
    .modal-head h2 { margin:0; color:#34443a; font:400 23px/1.2 var(--serif); }
    .modal-subtitle { margin:5px 0 0; color:#829087; font-size:9px; }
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
    .form-errors { padding:9px 11px; border:1px solid #f0d7cc; border-radius:6px; color:#945443; background:#fff7f3; font-size:9px; }
    .form-errors p { margin:2px 0; }
    .modal-actions { display:flex; justify-content:flex-end; gap:8px; margin:4px -22px -20px; padding:14px 22px 0; border-top:1px solid #eef0ed; }
    .recurrence-note { display:flex; gap:7px; margin:0; padding:9px 10px; border-radius:5px; color:#657d68; background:#f1f6f0; font-size:9px; line-height:1.5; }
    .recurrence-note span { font-size:12px; }
    @media (max-width:650px) {
      .maintenance-summary { gap:7px; }
      .maintenance-summary article { gap:7px; padding:10px 8px; }
      .summary-icon { width:23px; height:23px; }
      .maintenance-summary small { font-size:7px; }
      .task-list { padding:0 13px; }
      .tasks-header { padding:15px 13px 12px; align-items:flex-start; flex-direction:column; }
      .view-tabs { align-self:stretch; }
      .view-tabs button { flex:1; justify-content:center; }
      .task-row { gap:8px; }
      .task-check { width:24px; height:24px; flex-basis:24px; }
      .button-complete { padding:0 7px; }
    }
    @media (max-width:420px) {
      .page-heading { align-items:flex-start; }
      h1 { font-size:27px; }
      .intro { max-width:245px; line-height:1.5; }
      .page-heading > .button { padding:0 8px; font-size:8px; }
      .task-row { align-items:flex-start; flex-wrap:wrap; }
      .task-main { flex:1; }
      .button-complete { margin-left:32px; }
      .form-grid { grid-template-columns:1fr; }
      .modal-backdrop { padding:10px; }
      .modal-head, .modal form { padding-left:16px; padding-right:16px; }
      .modal-actions { margin-left:-16px; margin-right:-16px; padding-left:16px; padding-right:16px; }
    }
  `
})
export class MaintenanceComponent {
  protected readonly store = inject(HomebaseStore);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly today = todayISO();
  protected readonly view = signal<TaskView>('upcoming');
  protected readonly createOpen = signal(false);
  protected readonly completingTask = signal<MaintenanceTask | null>(null);
  protected readonly formErrors = signal<string[]>([]);
  protected readonly completedTasks = computed(() =>
    this.store.database().maintenanceTasks.filter((task) => task.occurrences.length > 0)
  );
  protected readonly completedCount = computed(() =>
    this.store.database().maintenanceTasks.reduce((count, task) => count + task.occurrences.length, 0)
  );
  protected readonly overdueCount = computed(() =>
    this.store.upcomingTasks().filter((task) => task.dueDate < this.today).length
  );
  protected readonly upcomingCount = computed(() => {
    const horizon = addDays(this.today, 30);
    return this.store.upcomingTasks().filter((task) => task.dueDate >= this.today && task.dueDate <= horizon).length;
  });
  protected readonly formatMoney = formatCurrency;
  protected readonly createForm = this.fb.group({
    assetId: ['', Validators.required],
    title: ['', Validators.required],
    description: [''],
    dueDate: [this.today, Validators.required],
    frequency: ['once' as MaintenanceFrequency, Validators.required],
    priority: ['medium' as MaintenancePriority, Validators.required]
  });
  protected readonly completeForm = this.fb.group({
    completedDate: [this.today, Validators.required],
    notes: [''],
    cost: [0, [Validators.min(0)]]
  });

  protected openCreate(): void {
    this.formErrors.set([]);
    this.createForm.reset({
      assetId: '',
      title: '',
      description: '',
      dueDate: this.today,
      frequency: 'once',
      priority: 'medium'
    });
    this.createOpen.set(true);
  }

  protected closeCreate(): void {
    this.createOpen.set(false);
    this.formErrors.set([]);
  }

  protected saveTask(): void {
    this.formErrors.set([]);
    this.createForm.markAllAsTouched();
    if (this.createForm.invalid) {
      this.formErrors.set([
        ...(this.createForm.controls.assetId.invalid ? ['Choose an asset for this task.'] : []),
        ...(this.createForm.controls.title.invalid ? ['Give this task a name.'] : []),
        ...(this.createForm.controls.dueDate.invalid ? ['Choose a valid due date.'] : [])
      ]);
      return;
    }
    try {
      const task = this.store.addMaintenanceTask(this.createForm.getRawValue());
      this.createOpen.set(false);
      this.store.notify(`Added “${task.title}” to the maintenance schedule.`);
    } catch (error) {
      this.formErrors.set(error instanceof DomainValidationError ? error.errors : ['The task could not be saved.']);
    }
  }

  protected openComplete(task: MaintenanceTask): void {
    this.formErrors.set([]);
    this.completeForm.reset({ completedDate: this.today, notes: '', cost: 0 });
    this.completingTask.set(task);
  }

  protected closeComplete(): void {
    this.completingTask.set(null);
    this.formErrors.set([]);
  }

  protected completeTask(): void {
    const task = this.completingTask();
    if (!task) return;
    this.formErrors.set([]);
    this.completeForm.markAllAsTouched();
    if (this.completeForm.invalid) {
      this.formErrors.set([
        ...(this.completeForm.controls.completedDate.invalid ? ['Choose a valid completion date.'] : []),
        ...(this.completeForm.controls.cost.invalid ? ['Cost must be zero or more.'] : [])
      ]);
      return;
    }
    try {
      this.store.completeMaintenance(task.id, this.completeForm.getRawValue());
      this.completingTask.set(null);
      this.store.notify(`Recorded completion of “${task.title}”.`);
    } catch (error) {
      this.formErrors.set(error instanceof DomainValidationError ? error.errors : ['The completion could not be saved.']);
    }
  }

  protected frequencyLabel(frequency: MaintenanceFrequency): string {
    return getTaskFrequencyLabel(frequency);
  }

  protected displayDate(date: string): string {
    return formatDate(date);
  }
}
