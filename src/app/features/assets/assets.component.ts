import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { addDays, todayISO } from '../../core/domain';
import { formatCurrency, formatDate } from '../../core/format';
import { HomebaseStore, DomainValidationError } from '../../core/homebase-store.service';
import {
  ASSET_CATEGORIES,
  Asset,
  AssetCategory,
  AssetCondition,
  AssetStatus
} from '../../core/models';

@Component({
  selector: 'hb-assets',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-heading">
      <div>
        <p class="eyebrow">YOUR HOUSEHOLD INVENTORY</p>
        <h1>The things you <em>keep.</em></h1>
        <p class="intro">A little context goes a long way when something needs care.</p>
      </div>
      <button type="button" class="button button-primary" (click)="openCreate()"><span aria-hidden="true">＋</span> Add an asset</button>
    </section>

    <section class="asset-toolbar" aria-label="Filter assets">
      <label class="search-box">
        <span class="search-icon" aria-hidden="true"></span>
        <input type="search" placeholder="Search your assets..." aria-label="Search assets" [value]="query()" (input)="setQuery($event)" />
      </label>
      <label class="select-filter">
        <span class="sr-only">Filter by category</span>
        <select [value]="category()" (change)="setCategory($event)">
          <option value="all">All categories</option>
          @for (item of categories; track item) { <option [value]="item">{{ item }}</option> }
        </select>
      </label>
      <button type="button" class="button button-quiet" [class.selected]="showArchived()" (click)="showArchived.update(value => !value)">
        {{ showArchived() ? 'Show active assets' : 'Archived' }}
        @if (store.archivedAssets().length) { <span class="archive-count">{{ store.archivedAssets().length }}</span> }
      </button>
    </section>

    <div class="assets-summary">
      <span><strong>{{ filteredAssets().length }}</strong> {{ filteredAssets().length === 1 ? 'asset' : 'assets' }}{{ showArchived() ? ' archived' : ' in your home' }}</span>
      <span class="summary-note">Select an asset to see its details and history</span>
    </div>

    @if (filteredAssets().length) {
      <section class="asset-grid" aria-label="Assets">
        @for (asset of filteredAssets(); track asset.id) {
          <button type="button" class="asset-card" (click)="openDetail(asset)">
            <div class="asset-card-top">
              <span class="asset-art" [class]="categoryClass(asset.category)" aria-hidden="true">
                <span>{{ categoryGlyph(asset.category) }}</span>
              </span>
              <span class="asset-tags">
                <span class="status-tag" [class]="'status-' + asset.status">{{ statusLabel(asset.status) }}</span>
                <span class="condition-tag" [class]="'condition-' + asset.condition">{{ asset.condition }}</span>
              </span>
            </div>
            <span class="asset-category">{{ asset.category }}</span>
            <strong class="asset-name">{{ asset.name }}</strong>
            <span class="asset-meta">{{ asset.brand || 'Brand not recorded' }}{{ asset.model ? ' · ' + asset.model : '' }}</span>
            <span class="asset-card-foot">
              @if (store.warrantyForAsset(asset.id); as warranty) {
                <span class="warranty-indicator" [class.expiring]="warranty.expiryDate <= expiringHorizon">
                  <i></i>{{ warranty.expiryDate <= expiringHorizon ? 'Warranty soon' : 'Warranty recorded' }}
                </span>
              } @else {
                <span class="muted-indicator">No warranty details</span>
              }
              <span class="open-arrow" aria-hidden="true">↗</span>
            </span>
          </button>
        }
      </section>
    } @else {
      <section class="empty-panel">
        <span class="empty-illustration" aria-hidden="true">⌂</span>
        @if (query() || category() !== 'all') {
          <h2>No matches this time</h2><p>Try a different search or category.</p>
          <button type="button" class="text-button" (click)="clearFilters()">Clear filters</button>
        } @else if (showArchived()) {
          <h2>No archived assets</h2><p>Assets you archive will be kept here, along with their records.</p>
          <button type="button" class="text-button" (click)="showArchived.set(false)">Return to active assets</button>
        } @else {
          <h2>A home for the things you own</h2><p>Add an appliance, system, or keepsake to begin its record.</p>
          <button type="button" class="button button-primary" (click)="openCreate()">Add your first asset</button>
        }
      </section>
    }

    @if (editorOpen()) {
      <div class="modal-backdrop" (click)="closeEditor()">
        <section class="modal asset-editor" role="dialog" aria-modal="true" aria-labelledby="editor-title" (click)="$event.stopPropagation()">
          <header class="modal-head">
            <div><p class="eyebrow">{{ editingId() ? 'KEEP THE RECORD CURRENT' : 'ADD TO YOUR HOME' }}</p><h2 id="editor-title">{{ editingId() ? 'Edit asset' : 'New asset' }}</h2></div>
            <button type="button" class="icon-close" aria-label="Close asset form" (click)="closeEditor()">×</button>
          </header>
          <form [formGroup]="form" (ngSubmit)="saveAsset()" novalidate>
            @if (formErrors().length) { <div class="form-errors" role="alert"><strong>There’s something to check</strong><ul>@for (error of formErrors(); track error) { <li>{{ error }}</li> }</ul></div> }
            <div class="form-grid">
              <label class="field full"><span>Asset name <i>*</i></span><input formControlName="name" placeholder="e.g. Front-load washer" autocomplete="off" /><small class="field-error" [class.visible]="isInvalid('name')">Enter a name for this asset.</small></label>
              <label class="field"><span>Category <i>*</i></span><select formControlName="category">@for (item of categories; track item) { <option [value]="item">{{ item }}</option> }</select></label>
              <label class="field"><span>Condition</span><select formControlName="condition"><option value="excellent">Excellent</option><option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option></select></label>
              <label class="field"><span>Status</span><select formControlName="status"><option value="in-use">In use</option><option value="needs-repair">Needs repair</option><option value="stored">In storage</option></select></label>
              <label class="field"><span>Brand</span><input formControlName="brand" placeholder="e.g. Northstar" /></label>
              <label class="field"><span>Model</span><input formControlName="model" placeholder="Model name or number" /></label>
              <label class="field"><span>Serial number</span><input formControlName="serialNumber" placeholder="Optional" /></label>
              <label class="field"><span>Purchase date</span><input type="date" [max]="today" formControlName="purchaseDate" /><small class="field-error" [class.visible]="isInvalid('purchaseDate')">Enter a valid purchase date.</small></label>
              <label class="field"><span>Purchase price</span><span class="input-prefix"><i>$</i><input type="number" min="0" step="0.01" formControlName="purchasePrice" /></span><small class="field-error" [class.visible]="isInvalid('purchasePrice')">Price cannot be negative.</small></label>
              <label class="field full"><span>Description</span><textarea rows="2" formControlName="description" placeholder="Anything useful to remember about this item"></textarea></label>
            </div>
            <div class="form-section-title"><span>Warranty</span><small>Optional · one primary coverage record per asset</small></div>
            <div class="form-grid warranty-fields">
              <label class="field"><span>Coverage starts</span><input type="date" formControlName="warrantyStartDate" /></label>
              <label class="field"><span>Coverage expires</span><input type="date" formControlName="warrantyExpiryDate" /></label>
              <label class="field full"><span>Provider</span><input formControlName="warrantyProvider" placeholder="Manufacturer or provider" /></label>
              <label class="field full"><span>Notes</span><textarea rows="2" formControlName="warrantyNotes" placeholder="Coverage terms, claim reference, or where paperwork is kept"></textarea></label>
            </div>
            <footer class="modal-actions">
              <button type="button" class="button button-quiet" (click)="closeEditor()">Cancel</button>
              <button type="submit" class="button button-primary">{{ editingId() ? 'Save changes' : 'Add asset' }}</button>
            </footer>
          </form>
        </section>
      </div>
    }

    @if (detailAsset(); as asset) {
      <div class="modal-backdrop" (click)="closeDetail()">
        <section class="modal detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title" (click)="$event.stopPropagation()">
          <header class="modal-head">
            <div><p class="eyebrow">{{ asset.category }} · {{ statusLabel(asset.status) }} · {{ asset.condition }}</p><h2 id="detail-title">{{ asset.name }}</h2></div>
            <button type="button" class="icon-close" aria-label="Close asset details" (click)="closeDetail()">×</button>
          </header>
          <div class="detail-body">
            <div class="detail-summary">
              <div><small>BRAND &amp; MODEL</small><strong>{{ asset.brand || 'Not recorded' }}{{ asset.model ? ' · ' + asset.model : '' }}</strong></div>
              <div><small>PURCHASED</small><strong>{{ asset.purchaseDate ? displayDate(asset.purchaseDate) : 'Not recorded' }}</strong></div>
              <div><small>PURCHASE PRICE</small><strong>{{ formatMoney(asset.purchasePrice) }}</strong></div>
              <div><small>CARE COSTS</small><strong>{{ formatMoney(store.costsForAsset(asset.id)) }}</strong></div>
              @if (asset.serialNumber) { <div><small>SERIAL NUMBER</small><strong>{{ asset.serialNumber }}</strong></div> }
            </div>
            @if (asset.description) { <p class="detail-description">{{ asset.description }}</p> }
            @if (store.warrantyForAsset(asset.id); as warranty) {
              <section class="detail-section">
                <h3>Warranty</h3>
                <p><strong>{{ warranty.provider || 'Coverage' }}</strong> · {{ displayDate(warranty.startDate) }} – {{ displayDate(warranty.expiryDate) }}</p>
                @if (warranty.notes) { <small>{{ warranty.notes }}</small> }
              </section>
            }
            <section class="detail-section">
              <h3>Maintenance schedule</h3>
              @if (store.tasksForAsset(asset.id).length) {
                @for (task of store.tasksForAsset(asset.id); track task.id) {
                  <p class="detail-line"><span>{{ task.title }}</span><small>{{ task.completed ? 'Complete' : 'Due ' + displayDate(task.dueDate) }}</small></p>
                }
              } @else { <p class="detail-muted">No tasks scheduled for this asset.</p> }
            </section>
            <section class="detail-section">
              <h3>Activity history</h3>
              @if (store.activitiesForAsset(asset.id).length) {
                @for (activity of store.activitiesForAsset(asset.id).slice(0, 5); track activity.id) {
                  <p class="detail-line"><span><i [class.repair]="activity.type === 'repair'"></i>{{ activity.description }}</span><small>{{ displayDate(activity.date) }} · {{ formatMoney(activity.cost) }}</small></p>
                }
              } @else { <p class="detail-muted">No repairs or maintenance recorded yet.</p> }
            </section>
          </div>
          <footer class="modal-actions detail-actions">
            <button type="button" class="button button-quiet archive-action" (click)="toggleArchive(asset)">{{ asset.archivedAt === null ? 'Archive asset' : 'Restore asset' }}</button>
            <button type="button" class="button button-quiet" (click)="closeDetail()">Close</button>
            <button type="button" class="button button-primary" (click)="editAsset(asset)">Edit asset</button>
          </footer>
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
    .asset-toolbar { display:flex; align-items:center; gap:9px; padding:11px; border:1px solid var(--line); border-radius:8px; background:#fff; }
    .search-box { display:flex; align-items:center; gap:9px; flex:1; min-width:180px; padding:0 10px; height:32px; border:1px solid #e8ece8; border-radius:5px; background:#fbfcfb; }
    .search-icon { width:12px; height:12px; border:1.4px solid #8e9a91; border-radius:50%; position:relative; flex:0 0 12px; }
    .search-icon::after { content:''; position:absolute; width:5px; height:1px; right:-4px; bottom:-2px; background:#8e9a91; transform:rotate(45deg); }
    .search-box input { width:100%; border:0; outline:0; background:transparent; color:#48564c; font:10px var(--sans); }
    .search-box input::placeholder { color:#a0aaa2; }
    .select-filter select, .field select, .field input, .field textarea { color:#526055; font:10px var(--sans); }
    .select-filter select { height:32px; min-width:130px; padding:0 26px 0 9px; border:1px solid #e8ece8; border-radius:5px; background:#fbfcfb; }
    .archive-count { display:inline-grid; place-items:center; min-width:17px; height:17px; margin-left:3px; border-radius:10px; background:#edf2ed; font-size:9px; }
    .assets-summary { display:flex; justify-content:space-between; margin:17px 2px 11px; color:#6c7970; font-size:10px; }
    .assets-summary strong { color:#3e5144; font-weight:600; }
    .summary-note { color:#98a29a; font-size:9px; }
    .asset-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:13px; }
    .asset-card { min-width:0; text-align:left; padding:15px 15px 12px; border:1px solid var(--line); border-radius:8px; background:#fff; cursor:pointer; box-shadow:0 1px 2px #1e30240a; transition:transform .15s, box-shadow .15s, border-color .15s; }
    .asset-card:hover { transform:translateY(-2px); border-color:#d1ddd2; box-shadow:0 6px 16px #2b3c3010; }
    .asset-card-top { display:flex; align-items:flex-start; justify-content:space-between; }
    .asset-art { width:43px; height:43px; display:grid; place-items:center; border-radius:9px; color:#628065; background:#eff5ef; }
    .asset-art span { font-size:20px; font-family:var(--serif); }
    .asset-art.cat-electronics { color:#647e91; background:#eff4f7; }
    .asset-art.cat-furniture { color:#977758; background:#f6f1eb; }
    .asset-art.cat-home-systems { color:#777092; background:#f1eff7; }
    .asset-art.cat-outdoor { color:#64816a; background:#edf4ed; }
    .asset-art.cat-vehicles { color:#947b58; background:#f6f3eb; }
    .asset-art.cat-other { color:#777f77; background:#f1f3f0; }
    .asset-tags { display:flex; flex-direction:column; align-items:flex-end; gap:4px; }
    .status-tag, .condition-tag { padding:4px 7px; border-radius:12px; color:#5f7c64; background:#eff5ef; font-size:8px; white-space:nowrap; }
    .status-needs-repair { color:#9a6652; background:#fbefea; }
    .status-stored { color:#697c87; background:#eef3f6; }
    .condition-tag { text-transform:capitalize; }
    .condition-fair { color:#997442; background:#fbf4e8; }
    .condition-poor { color:#9a6652; background:#fbefea; }
    .asset-category { display:block; margin-top:14px; color:#869188; font-size:8px; text-transform:uppercase; letter-spacing:.8px; }
    .asset-name { display:block; margin-top:4px; overflow:hidden; color:#37463c; font:400 17px/1.3 var(--serif); text-overflow:ellipsis; white-space:nowrap; }
    .asset-meta { display:block; margin-top:4px; min-height:13px; overflow:hidden; color:#89958d; font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
    .asset-card-foot { display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:13px; padding-top:10px; border-top:1px solid #eff1ef; }
    .warranty-indicator, .muted-indicator { display:flex; align-items:center; gap:5px; color:#76857a; font-size:8px; }
    .warranty-indicator i { width:5px; height:5px; border-radius:50%; background:#79a07a; }
    .warranty-indicator.expiring { color:#a47642; }
    .warranty-indicator.expiring i { background:#d0a361; }
    .muted-indicator { color:#a0aaa2; }
    .open-arrow { color:#9aa69c; font-size:11px; }
    .empty-panel { min-height:285px; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:30px; border:1px dashed #dce3dc; border-radius:9px; background:#fbfcfa; text-align:center; }
    .empty-illustration { width:43px; height:43px; display:grid; place-items:center; border-radius:12px; color:#729073; background:#edf4ed; font-size:25px; }
    .empty-panel h2 { margin:14px 0 0; color:#405046; font:400 22px var(--serif); }
    .empty-panel p { margin:7px 0 14px; color:#859188; font-size:10px; }
    .text-button { padding:4px; border:0; background:none; color:#5a805f; font:600 10px var(--sans); cursor:pointer; }
    .modal { width:min(660px,100%); max-height:min(90vh,850px); }
    .asset-editor form { padding:16px 23px 20px; }
    .form-section-title { display:flex; align-items:baseline; gap:8px; padding:15px 0 10px; margin-top:16px; border-top:1px solid #edf0ec; color:#415147; font:400 15px var(--serif); }
    .form-section-title small { color:#99a29b; font:9px var(--sans); }
    .detail-modal { width:min(580px,100%); }
    .detail-body { padding:18px 23px 8px; }
    .detail-summary { display:grid; grid-template-columns:1fr 1fr; gap:14px 18px; padding:14px; border-radius:7px; background:#f7f9f6; }
    .detail-summary > div { min-width:0; }
    .detail-summary small { display:block; color:#89958c; font-size:7px; font-weight:700; letter-spacing:.8px; }
    .detail-summary strong { display:block; margin-top:5px; overflow-wrap:anywhere; color:#4c5a50; font-size:10px; font-weight:600; }
    .detail-description { margin:14px 0 4px; color:#758178; font-size:10px; line-height:1.6; }
    .detail-section { padding:13px 0 5px; border-top:1px solid #eef0ed; }
    .detail-section h3 { margin:0 0 8px; color:#415147; font:400 15px var(--serif); }
    .detail-section p { color:#6c7970; font-size:9px; line-height:1.5; }
    .detail-section > p:not(.detail-line) { margin:5px 0; }
    .detail-section > small { color:#929d94; font-size:8px; }
    .detail-line { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:7px 0; margin:0; border-top:1px solid #f1f3f0; }
    .detail-line > span { display:flex; align-items:center; gap:6px; color:#59675d; }
    .detail-line > small { flex:0 0 auto; color:#8b968e; font-size:8px; }
    .detail-line i { width:6px; height:6px; border-radius:50%; background:#81a183; }
    .detail-line i.repair { background:#a49abb; }
    .detail-muted { color:#969f98 !important; }
    .detail-actions { justify-content:flex-end; }
    .archive-action { margin-right:auto; color:#9b6653; }
    .archive-action:hover { border-color:#e8cbbf; background:#fff8f4; color:#925741; }
    @media (max-width:900px) { .asset-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
    @media (max-width:650px) {
      .asset-toolbar { flex-wrap:wrap; }
      .search-box { flex-basis:100%; }
      .select-filter select { min-width:0; }
      .summary-note { display:none; }
      .asset-grid { grid-template-columns:1fr 1fr; gap:8px; }
      .asset-card { padding:12px 11px 10px; }
      .asset-name { font-size:15px; }
      .modal-backdrop { padding:10px; }
      .modal-head { padding:17px 16px 12px; }
      .asset-editor form { padding:14px 16px 17px; }
      .modal-actions { padding:13px 16px 16px; }
      .detail-body { padding:14px 16px 7px; }
      .detail-actions { flex-wrap:wrap; }
      .archive-action { width:100%; margin:0 0 3px; }
    }
    @media (max-width:420px) {
      .asset-grid { grid-template-columns:1fr; }
      .form-grid { grid-template-columns:1fr; }
      .field.full { grid-column:auto; }
      .form-section-title { flex-wrap:wrap; }
    }
  `
})
export class AssetsComponent {
  protected readonly store = inject(HomebaseStore);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly categories = ASSET_CATEGORIES;
  protected readonly today = todayISO();
  protected readonly expiringHorizon = addDays(this.today, 30);
  protected readonly query = signal('');
  protected readonly category = signal('all');
  protected readonly showArchived = signal(false);
  protected readonly editorOpen = signal(false);
  protected readonly detailAssetId = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly formErrors = signal<string[]>([]);
  protected readonly detailAsset = computed(() => {
    const id = this.detailAssetId();
    return id ? this.store.assetById(id) : undefined;
  });
  protected readonly filteredAssets = computed(() => {
    const needle = this.query().trim().toLowerCase();
    const assets = this.showArchived() ? this.store.archivedAssets() : this.store.activeAssets();
    return assets
      .filter((asset) => this.category() === 'all' || asset.category === this.category())
      .filter((asset) => {
        const searchable = `${asset.name} ${asset.brand} ${asset.model} ${asset.serialNumber} ${asset.category}`.toLowerCase();
        return !needle || searchable.includes(needle);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  protected readonly form = this.fb.group({
    name: ['', Validators.required],
    category: [ASSET_CATEGORIES[0] as AssetCategory, Validators.required],
    description: [''],
    brand: [''],
    model: [''],
    serialNumber: [''],
    purchaseDate: [''],
    purchasePrice: [0, [Validators.min(0)]],
    condition: ['good' as AssetCondition, Validators.required],
    status: ['in-use' as AssetStatus, Validators.required],
    warrantyStartDate: [''],
    warrantyExpiryDate: [''],
    warrantyProvider: [''],
    warrantyNotes: ['']
  });
  protected readonly formatMoney = formatCurrency;

  protected openCreate(): void {
    this.editingId.set(null);
    this.formErrors.set([]);
    this.form.reset({
      name: '',
      category: ASSET_CATEGORIES[0],
      description: '',
      brand: '',
      model: '',
      serialNumber: '',
      purchaseDate: '',
      purchasePrice: 0,
      condition: 'good',
      status: 'in-use',
      warrantyStartDate: '',
      warrantyExpiryDate: '',
      warrantyProvider: '',
      warrantyNotes: ''
    });
    this.editorOpen.set(true);
  }

  protected editAsset(asset: Asset): void {
    const warranty = this.store.warrantyForAsset(asset.id);
    this.formErrors.set([]);
    this.editingId.set(asset.id);
    this.form.reset({
      name: asset.name,
      category: asset.category,
      description: asset.description,
      brand: asset.brand,
      model: asset.model,
      serialNumber: asset.serialNumber,
      purchaseDate: asset.purchaseDate,
      purchasePrice: asset.purchasePrice,
      condition: asset.condition,
      status: asset.status,
      warrantyStartDate: warranty?.startDate ?? '',
      warrantyExpiryDate: warranty?.expiryDate ?? '',
      warrantyProvider: warranty?.provider ?? '',
      warrantyNotes: warranty?.notes ?? ''
    });
    this.detailAssetId.set(null);
    this.editorOpen.set(true);
  }

  protected saveAsset(): void {
    this.form.markAllAsTouched();
    this.formErrors.set([]);
    if (this.form.invalid) return;
    try {
      const saved = this.store.saveAsset(this.form.getRawValue(), this.editingId() ?? undefined);
      this.editorOpen.set(false);
      this.store.notify(this.editingId() ? `Updated ${saved.name}.` : `Added ${saved.name} to your home.`);
    } catch (error) {
      this.formErrors.set(error instanceof DomainValidationError ? error.errors : ['The asset could not be saved.']);
    }
  }

  protected closeEditor(): void {
    this.editorOpen.set(false);
    this.formErrors.set([]);
  }

  protected openDetail(asset: Asset): void {
    this.detailAssetId.set(asset.id);
  }

  protected closeDetail(): void {
    this.detailAssetId.set(null);
  }

  protected toggleArchive(asset: Asset): void {
    const archive = asset.archivedAt === null;
    this.store.setAssetArchived(asset.id, archive);
    this.detailAssetId.set(null);
    this.store.notify(archive ? `${asset.name} was archived.` : `${asset.name} was restored.`);
  }

  protected isInvalid(controlName: string): boolean {
    const control = this.form.get(controlName);
    return Boolean(control?.invalid && control.touched);
  }

  protected categoryClass(category: string): string {
    return `cat-${category.toLowerCase().replaceAll(' ', '-')}`;
  }

  protected categoryGlyph(category: string): string {
    return {
      Appliances: '◉',
      Electronics: '▤',
      Furniture: '▱',
      'Home systems': '⌁',
      Outdoor: '⌘',
      Vehicles: '◈',
      Other: '◇'
    }[category] ?? '◇';
  }

  protected displayDate(date: string): string {
    return formatDate(date);
  }

  protected statusLabel(status: AssetStatus): string {
    return {
      'in-use': 'In use',
      'needs-repair': 'Needs repair',
      stored: 'In storage'
    }[status];
  }

  protected setQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected setCategory(event: Event): void {
    this.category.set((event.target as HTMLSelectElement).value);
  }

  protected clearFilters(): void {
    this.query.set('');
    this.category.set('all');
  }
}
