import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HomebaseStore } from './core/homebase-store.service';

@Component({
  selector: 'hb-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" routerLink="/overview" aria-label="Homebase overview">
          <span class="brand-mark" aria-hidden="true"><span></span></span>
          <span>homebase<small>HOUSEHOLD, IN GOOD ORDER</small></span>
        </a>

        <div class="nav-label">YOUR HOME</div>
        <nav class="primary-nav" aria-label="Main navigation">
          <a routerLink="/overview" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <span class="nav-icon overview-icon" aria-hidden="true"></span>Overview
          </a>
          <a routerLink="/assets" routerLinkActive="active">
            <span class="nav-icon assets-icon" aria-hidden="true"></span>Assets
            <span class="nav-count">{{ store.activeAssets().length }}</span>
          </a>
          <a routerLink="/maintenance" routerLinkActive="active">
            <span class="nav-icon maintenance-icon" aria-hidden="true"></span>Maintenance
            @if (store.dashboard().overdueMaintenanceCount > 0) {
              <span class="nav-alert" aria-label="Overdue tasks">
                {{ store.dashboard().overdueMaintenanceCount }}
              </span>
            }
          </a>
          <a routerLink="/warranties" routerLinkActive="active">
            <span class="nav-icon warranty-icon" aria-hidden="true"></span>Warranties
          </a>
          <a routerLink="/activity" routerLinkActive="active">
            <span class="nav-icon activity-icon" aria-hidden="true"></span>Activity
          </a>
        </nav>

        <div class="sidebar-bottom">
          <div class="home-card">
            <span class="home-card-icon" aria-hidden="true">⌂</span>
            <div><strong>My home</strong><small>Household workspace</small></div>
            <span class="online-dot" [class.offline]="store.storageWarning()" [attr.aria-label]="store.storageWarning() ? 'Storage needs attention' : 'Saved on this device'"></span>
          </div>
          <p>Private by design.<br />Your records stay in this browser.</p>
        </div>
      </aside>

      <div class="main-shell">
        <header class="topbar">
          <div class="breadcrumb"><span>My home</span><span class="crumb-divider">/</span><strong>Homebase</strong></div>
          <div class="topbar-right">
            <span class="local-status" [class.warning]="store.storageWarning()"><i></i>{{ store.storageWarning() ? 'Storage needs attention' : 'Saved on this device' }}</span>
            <span class="avatar" aria-label="Household profile">H</span>
          </div>
        </header>

        <main class="page-content">
          @if (store.storageWarning()) {
            <div class="storage-banner" role="alert">
              <span class="banner-mark" aria-hidden="true">!</span>
              <div><strong>Storage needs attention</strong><p>{{ store.storageWarning() }}</p></div>
            </div>
          }
          <router-outlet />
        </main>
      </div>
      @if (store.message()) {
        <div class="toast" role="status">{{ store.message() }}</div>
      }
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100vh; }
    .app-shell { display: flex; min-height: 100vh; background: var(--canvas); }
    .sidebar {
      background: var(--sidebar); color: #e7ece8; width: 248px; flex: 0 0 248px;
      padding: 27px 16px 20px; display: flex; flex-direction: column; border-right: 1px solid #26342e;
    }
    .brand { display: flex; align-items: center; gap: 11px; color: #f7faf7; text-decoration: none; padding: 0 11px; }
    .brand > span:last-child { font-family: var(--serif); font-size: 20px; letter-spacing: -.5px; }
    .brand small { display: block; margin-top: 3px; font: 600 8px var(--sans); color: #96a59c; letter-spacing: 1.25px; }
    .brand-mark { width: 30px; height: 30px; border: 1px solid #748f7b; border-radius: 9px; display: grid; place-items: center; }
    .brand-mark span { width: 12px; height: 12px; background: var(--green); border-radius: 3px 8px 3px 8px; transform: rotate(-15deg); }
    .nav-label { color: #7f9086; font-size: 9px; font-weight: 700; letter-spacing: 1.3px; margin: 49px 12px 12px; }
    .primary-nav { display: grid; gap: 5px; }
    .primary-nav a { min-height: 42px; display: flex; align-items: center; gap: 12px; color: #aab7ae; border-radius: 7px; padding: 0 12px; font-size: 12px; font-weight: 550; text-decoration: none; transition: background .15s, color .15s; }
    .primary-nav a:hover { color: #fff; background: #1d2b24; }
    .primary-nav a.active { background: #263a2d; color: #f7faf7; box-shadow: inset 2px 0 var(--green); }
    .nav-icon { width: 16px; height: 16px; position: relative; color: currentColor; opacity: .8; }
    .overview-icon { border: 1.5px solid currentColor; border-radius: 4px; }
    .overview-icon::before, .overview-icon::after { content: ''; position: absolute; background: currentColor; opacity: .8; }
    .overview-icon::before { width: 4px; height: 4px; left: 2px; top: 2px; box-shadow: 6px 0 currentColor, 0 6px currentColor, 6px 6px currentColor; }
    .assets-icon { border: 1.5px solid currentColor; border-radius: 3px; }
    .assets-icon::before { content: ''; position: absolute; left: 3px; right: 3px; top: 4px; height: 1px; background: currentColor; box-shadow: 0 4px currentColor; }
    .maintenance-icon { border: 1.5px solid currentColor; border-radius: 50%; }
    .maintenance-icon::before { content: ''; position: absolute; left: 6px; top: 2px; width: 1px; height: 6px; background: currentColor; transform-origin: bottom; transform: rotate(20deg); }
    .warranty-icon { border: 1.5px solid currentColor; border-radius: 8px 8px 6px 6px; clip-path: polygon(50% 0, 100% 20%, 90% 78%, 50% 100%, 10% 78%, 0 20%); }
    .activity-icon { border-left: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; }
    .activity-icon::before { content: ''; position: absolute; left: 2px; bottom: 3px; width: 12px; height: 8px; border-top: 1.5px solid currentColor; transform: skewY(-32deg); }
    .nav-count, .nav-alert { margin-left: auto; font-size: 10px; }
    .nav-count { color: #899a8f; }
    .nav-alert { min-width: 17px; height: 17px; display: grid; place-items: center; color: #f6c88c; background: #573d27; border-radius: 20px; font-size: 9px; }
    .sidebar-bottom { margin-top: auto; }
    .home-card { min-height: 53px; padding: 10px; display: flex; align-items: center; gap: 9px; border: 1px solid #2d3b34; border-radius: 8px; background: #1a2821; }
    .home-card-icon { width: 28px; height: 28px; display: grid; place-items: center; background: #354d3b; color: #c9decf; border-radius: 7px; font-size: 20px; }
    .home-card strong, .home-card small { display: block; }
    .home-card strong { color: #e7ece8; font-size: 10px; font-weight: 600; }
    .home-card small { margin-top: 3px; color: #87988d; font-size: 9px; }
    .online-dot { width: 6px; height: 6px; margin-left: auto; border-radius: 50%; background: #75a982; box-shadow: 0 0 0 3px #304338; }
    .online-dot.offline { background: #d3a15c; box-shadow: 0 0 0 3px #52432e; }
    .sidebar-bottom > p { color: #74857b; font-size: 9px; line-height: 1.65; margin: 15px 10px 0; }
    .main-shell { min-width: 0; flex: 1; }
    .topbar { height: 62px; display: flex; align-items: center; justify-content: space-between; padding: 0 42px; background: #fff; border-bottom: 1px solid var(--line); }
    .breadcrumb { display: flex; gap: 10px; align-items: center; font-size: 11px; color: #7d8981; }
    .breadcrumb strong { color: #435148; font-weight: 600; }
    .crumb-divider { color: #c2c9c4; }
    .topbar-right { display: flex; align-items: center; gap: 18px; }
    .local-status { display: flex; align-items: center; gap: 7px; color: #78857c; font-size: 10px; }
    .local-status i { width: 6px; height: 6px; border-radius: 50%; background: #70a27a; }
    .local-status.warning { color: #966d37; }
    .local-status.warning i { background: #d3a15c; }
    .avatar { display: grid; place-items: center; width: 29px; height: 29px; border-radius: 50%; color: #49624f; background: #e9efe9; font: 600 11px var(--serif); }
    .page-content { max-width: 1460px; margin: 0 auto; padding: 34px 42px 58px; }
    .storage-banner { display: flex; gap: 12px; align-items: flex-start; padding: 13px 15px; margin-bottom: 24px; color: #68471f; border: 1px solid #ead8b7; border-radius: 9px; background: #fffaf0; }
    .banner-mark { width: 19px; height: 19px; flex: 0 0 19px; display: grid; place-items: center; border-radius: 50%; background: #f5e8cb; font-size: 11px; font-weight: 700; }
    .storage-banner strong { font-size: 11px; }
    .storage-banner p { margin: 3px 0 0; font-size: 10px; line-height: 1.5; }
    .toast { position: fixed; z-index: 20; bottom: 25px; left: 50%; transform: translateX(-50%); padding: 12px 17px; border: 1px solid #34523b; border-radius: 8px; background: #23392a; color: white; font-size: 12px; box-shadow: 0 10px 30px #17231d38; }
    @media (max-width: 900px) {
      .sidebar { width: 205px; flex-basis: 205px; }
      .topbar { padding: 0 25px; }
      .page-content { padding: 28px 25px 48px; }
    }
    @media (max-width: 680px) {
      .app-shell { display: block; }
      .sidebar { width: auto; padding: 14px 14px 0; border-right: 0; border-bottom: 1px solid #26342e; }
      .brand { padding: 0 3px 12px; }
      .brand > span:last-child { font-size: 18px; }
      .brand-mark { width: 27px; height: 27px; }
      .nav-label, .sidebar-bottom { display: none; }
      .primary-nav { display: flex; overflow-x: auto; gap: 2px; }
      .primary-nav a { flex: 0 0 auto; min-height: 42px; padding: 0 10px; gap: 7px; font-size: 10px; }
      .nav-icon { width: 13px; height: 13px; }
      .topbar { height: 48px; padding: 0 17px; }
      .local-status { font-size: 9px; }
      .topbar-right { gap: 10px; }
      .avatar { width: 25px; height: 25px; }
      .page-content { padding: 23px 17px 40px; }
    }
    @media (max-width: 390px) {
      .primary-nav a { padding: 0 8px; gap: 5px; font-size: 9px; }
      .nav-count { display: none; }
      .local-status { display: none; }
    }
  `
})
export class AppComponent {
  protected readonly store = inject(HomebaseStore);
}
