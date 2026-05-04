// main.js — App entry point, router, and global utilities
import './styles/main.css';
import { renderDashboard } from './components/Dashboard.js';
import { renderPortfolio } from './components/Portfolio.js';
import { renderStockDetail } from './components/StockDetail.js';
import { renderSentiment } from './components/SentimentPanel.js';
import { renderSECFilings } from './components/SECFilings.js';
import { renderSettings } from './components/Settings.js';

// ─── Router ──────────────────────────────────────────
const routes = {
  dashboard: { render: renderDashboard, label: 'Dashboard' },
  portfolio: { render: renderPortfolio, label: 'Portfolio' },
  stockdetail: { render: renderStockDetail, label: 'Stock Analysis' },
  sentiment: { render: renderSentiment, label: 'Sentiment' },
  sec: { render: renderSECFilings, label: 'SEC Filings' },
  settings: { render: renderSettings, label: 'Settings' },
};

let currentRoute = 'dashboard';
let routeParam = null;

export function navigate(route, param = null) {
  currentRoute = route;
  routeParam = param;
  renderRoute();
}

function renderRoute() {
  const main = document.getElementById('main-content');
  const handler = routes[currentRoute];
  if (!handler) return;

  // Update nav active state
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.route === currentRoute);
  });

  // Render the route
  handler.render(main, routeParam);
  routeParam = null;

  // Scroll to top
  main.scrollTo?.({ top: 0 });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ─── Modal ────────────────────────────────────────────
export function showModal(html) {
  const overlay = document.getElementById('modal-overlay');
  const container = document.getElementById('modal-container');
  container.innerHTML = html;
  overlay.classList.remove('hidden');
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeModal();
  }, { once: true });
}

export function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

// ─── Toast ────────────────────────────────────────────
export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ─── Market Status ────────────────────────────────────
function updateMarketStatus() {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 6=Sat
  const hour = now.getHours();
  const min = now.getMinutes();
  const totalMin = hour * 60 + min;
  const dot = document.querySelector('.status-dot');
  const text = document.getElementById('market-status-text');
  if (!dot || !text) return;

  const isWeekday = day >= 1 && day <= 5;
  // NYSE hours: 9:30 AM – 4:00 PM ET
  // Simplified: use local time
  const isOpen = isWeekday && totalMin >= 570 && totalMin < 960;

  if (isOpen) {
    dot.classList.remove('closed');
    text.textContent = 'Market Open';
  } else {
    dot.classList.add('closed');
    text.textContent = isWeekday ? 'Market Closed' : 'Weekend';
  }
}

// ─── Navigation wiring ───────────────────────────────
function initNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      navigate(item.dataset.route);
    });
  });
}

// ─── Bootstrap ───────────────────────────────────────
function init() {
  initNav();
  updateMarketStatus();
  setInterval(updateMarketStatus, 60000);

  // Show onboarding if no API key set
  const avKey = localStorage.getItem('av_api_key');
  if (!avKey) {
    currentRoute = 'dashboard';
    renderRoute();
    setTimeout(() => {
      showToast('👋 Welcome to Stonks! Go to Settings to add your Alpha Vantage API key.', 'info');
    }, 800);
  } else {
    renderRoute();
  }
}

document.addEventListener('DOMContentLoaded', init);
