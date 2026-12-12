export const layout = (title: string, content: string, script?: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} | MGuide</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Inter', sans-serif; background-color: #f8fafc; }
    .glass { background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,0.3); }
    .btn { transition: all 0.2s ease-in-out; }
    .btn:hover { transform: translateY(-1px); }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #e2e8f0; }
    th { background-color: #f1f5f9; font-weight: 600; color: #475569; }
  </style>
</head>
<body class="text-slate-800 min-h-screen flex flex-col relative">
  ${content}
  
  <div id="toast-container" class="fixed top-4 right-4 z-[100] flex flex-col gap-2 items-end" aria-live="polite"></div>

  <script>
    window.showToast = function(message, type = 'success') {
      if (typeof message !== 'string' || !message.trim()) return;
      message = message.length > 200 ? message.slice(0, 197) + '...' : message;
      const container = document.getElementById('toast-container');
      const styles = {
        success: { bg: 'bg-emerald-500', icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />' },
        error:   { bg: 'bg-red-500',     icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />' },
        info:    { bg: 'bg-blue-500',    icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />' },
        warning: { bg: 'bg-amber-500',   icon: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />' }
      };
      const s = styles[type] || styles.success;
      const toast = document.createElement('div');
      toast.setAttribute('role', 'status');
      toast.className = \`max-w-sm w-full \${s.bg} text-white shadow-lg rounded-xl pointer-events-auto flex items-start ring-1 ring-black ring-opacity-5 transform transition-all duration-300 translate-y-[-1rem] opacity-0 cursor-pointer hover:brightness-110\`;
      toast.innerHTML = \`<div class="p-4 flex items-center gap-3 w-full">
        <svg class="h-5 w-5 shrink-0 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">\${s.icon}</svg>
        <p class="text-sm font-medium flex-1 break-words">\${message}</p>
        <svg class="h-4 w-4 shrink-0 text-white/80 hover:text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </div>\`;
      const dismiss = () => {
        toast.classList.add('opacity-0', 'translate-y-[-1rem]');
        setTimeout(() => toast.remove(), 300);
      };
      toast.addEventListener('click', dismiss);
      container.appendChild(toast);

      requestAnimationFrame(() => {
        toast.classList.remove('translate-y-[-1rem]', 'opacity-0');
      });

      setTimeout(dismiss, type === 'error' ? 5000 : 3000);
    }

    window.showConfirm = function(opts) {
      opts = opts || {};
      return new Promise(function(resolve) {
        let done = false;
        const box = document.createElement('div');
        box.setAttribute('role', 'alertdialog');
        box.setAttribute('aria-modal', 'true');
        box.className = 'fixed inset-0 z-[200] bg-slate-900/60 backdrop-blur-sm flex justify-center items-center p-4 opacity-0 transition-opacity duration-200';
        box.innerHTML = \`
          <div data-card class="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 transform transition-all duration-200 scale-95 opacity-90">
            <div class="flex flex-col items-center text-center">
              <div class="w-14 h-14 rounded-full bg-red-50 ring-8 ring-red-50/50 flex items-center justify-center mb-4">
                <svg class="w-7 h-7 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 data-title class="text-lg font-bold text-slate-800"></h3>
              <p data-message class="text-sm text-slate-500 mt-1.5 leading-relaxed"></p>
            </div>
            <div class="flex gap-3 mt-6">
              <button type="button" data-cancel class="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 font-semibold text-sm hover:bg-slate-50 active:scale-[0.98] transition">Cancel</button>
              <button type="button" data-confirm class="flex-1 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold text-sm shadow-sm shadow-red-500/30 active:scale-[0.98] transition"></button>
            </div>
          </div>\`;
        box.querySelector('[data-title]').textContent = opts.title || 'Are you sure?';
        box.querySelector('[data-message]').textContent = opts.message || 'This action cannot be undone.';
        box.querySelector('[data-confirm]').textContent = opts.confirmText || 'Confirm';
        if (opts.cancelText) box.querySelector('[data-cancel]').textContent = opts.cancelText;
        document.body.appendChild(box);

        const card = box.querySelector('[data-card]');
        const finish = function(val) {
          if (done) return;
          done = true;
          document.removeEventListener('keydown', onKey);
          box.classList.add('opacity-0');
          card.classList.add('scale-95');
          setTimeout(function() { box.remove(); resolve(val); }, 180);
        };
        const onKey = function(e) {
          if (e.key === 'Escape') finish(false);
          else if (e.key === 'Enter') { e.preventDefault(); finish(true); }
        };
        box.addEventListener('click', function(e) { if (e.target === box) finish(false); });
        box.querySelector('[data-cancel]').addEventListener('click', function() { finish(false); });
        box.querySelector('[data-confirm]').addEventListener('click', function() { finish(true); });
        document.addEventListener('keydown', onKey);

        requestAnimationFrame(function() {
          requestAnimationFrame(function() {
            box.classList.remove('opacity-0');
            card.classList.remove('scale-95', 'opacity-90');
            card.classList.add('scale-100', 'opacity-100');
            const cancelBtn = box.querySelector('[data-cancel]');
            if (cancelBtn) cancelBtn.focus();
          });
        });
      });
    }
  </script>
  ${script ? `<script>${script}</script>` : ''}
</body>
</html>
`
