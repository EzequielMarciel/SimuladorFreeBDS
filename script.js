// --- Global Variables ---
let desktop, taskbar, windowTemplate, startMenuTemplate, notepadIcon, folderIcon, terminalIcon;
let runningAppsContainer, currentTimeSpan, startButton, messageBox, messageText, closeMessageBoxBtn;
let terminalContentTemplate;

// --- OS State Variables ---
let openWindows = [];
let zIndexCounter = 100;
let isDragging = false;
let isResizing = false;
let currentDragWindow = null;
let currentResizeWindow = null;
let dragOffsetX, dragOffsetY;
let resizeStartX, resizeStartY, resizeStartWidth, resizeStartHeight;
let startMenu = null;

// --- Application Data ---
const appData = {
  terminal: { windowId: null, history: [] },
  notepad: { content: localStorage.getItem('notepadContent') || '', windowId: null },
  folder: {
    items: [
      { name: 'Documento1.txt', icon: 'https://placehold.co/30x30/CCCCFF/000000?text=DOC' },
      { name: 'Imagem.jpg', icon: 'https://placehold.co/30x30/FFCC99/000000?text=IMG' },
      { name: 'Planilha.xls', icon: 'https://placehold.co/30x30/CCFFCC/000000?text=XLS' }
    ],
    windowId: null
  }
};

const terminalCommands = {
  help: {
    description: 'Exibe esta lista de comandos.',
    execute: () => {
      let output = 'Comandos disponíveis:\n';
      for (const cmd in terminalCommands) {
        output += `  ${cmd.padEnd(10)} - ${terminalCommands[cmd].description}\n`;
      }
      return output;
    }
  },
  echo: {
    description: 'Repete o texto digitado.',
    execute: (args) => args.join(' ')
  },
  clear: {
    description: 'Limpa o histórico da tela do terminal.',
    execute: () => 'CLEAR_SCREEN'
  },
  date: {
    description: 'Exibe a data e hora atuais.',
    execute: () => new Date().toLocaleString('pt-BR')
  },
  'os-info': {
    description: 'Exibe informações sobre o simulador.',
    execute: () => 'Simulador Web XP (v1.0)\nDesenvolvido por um programador web em ascensão.'
  }
};

// --- Helper Functions ---
function showMessage(message) {
  if (!messageText || !messageBox) return;
  messageText.textContent = message;
  messageBox.style.display = 'flex';
}

function hideMessage() {
  if (!messageBox) return;
  messageBox.style.display = 'none';
}

function updateCurrentTime() {
  if (!currentTimeSpan) return;
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, '0');
  const minutes = now.getMinutes().toString().padStart(2, '0');
  currentTimeSpan.textContent = `${hours}:${minutes}`;
}

function focusWindow(windowId) {
  const el = document.getElementById(windowId);
  if (el) bringWindowToFront(el);
}

function processCommand(line) {
  if (!line) return '';
  const parts = line.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);
  if (terminalCommands[cmd]) {
    return terminalCommands[cmd].execute(args);
  }
  // built-in simulated commands
  switch (cmd) {
    case 'uname':
      if (args[0] === '-a') return 'FreeBSD 14.0-RELEASE-p6 GENERIC amd64';
      break;
    case 'ls':
      return '<span style="color:#FFFF00">Desktop/</span> <span style="color:#FFFF00">Documents/</span> index.html script.js style.css';
    case 'pkg':
      if (args[0] === 'install' && args[1]) return `Updating FreeBSD repository catalogue...\n... Installing ${args[1]}...\nInstallation complete.`;
      break;
    case 'exit':
      return 'EXIT_TERMINAL';
  }
  return `zsh: command not found: ${cmd}`;
}

function addAppToTaskbar(windowId, title) {
  if (!runningAppsContainer) return;
  // Remove existing app icon if it exists
  const existingIcon = runningAppsContainer.querySelector(`[data-window-id="${windowId}"]`);
  if (existingIcon) existingIcon.remove();

  const appIcon = document.createElement('div');
  appIcon.classList.add('running-app-icon');
  appIcon.dataset.windowId = windowId;
  appIcon.innerHTML = `
    <img src="https://placehold.co/30x30/FF0000/000000?text=APP" alt="${title}">
    <span>${title}</span>
  `;
  runningAppsContainer.appendChild(appIcon);

  appIcon.addEventListener('click', () => {
    const windowEl = document.getElementById(windowId);
    if (windowEl) {
      if (windowEl.style.display === 'none') {
        windowEl.style.display = 'flex';
        bringWindowToFront(windowEl);
      } else if (windowEl.style.display === 'flex') {
        minimizeWindow(windowEl);
      } else {
        bringWindowToFront(windowEl);
      }
    }
  });

  appIcon.classList.add('active');
}

function removeAppFromTaskbar(windowId) {
  if (!runningAppsContainer) return;
  const appIcon = runningAppsContainer.querySelector(`[data-window-id="${windowId}"]`);
  if (appIcon) appIcon.remove();
}

function bringWindowToFront(windowEl) {
  if (!windowEl) return;
  windowEl.style.zIndex = ++zIndexCounter;
  if (!runningAppsContainer) return;
  const appIcon = runningAppsContainer.querySelector(`[data-window-id="${windowEl.id}"]`);
  if (appIcon) appIcon.classList.add('active');
}

function closeWindow(windowEl) {
  if (!windowEl || !desktop) return;
  if (windowEl.parentNode === desktop) desktop.removeChild(windowEl);
  openWindows = openWindows.filter(w => w !== windowEl);
  removeAppFromTaskbar(windowEl.id);
  if (windowEl.dataset.type === 'notepad') appData.notepad.windowId = null;
  if (windowEl.dataset.type === 'folder') appData.folder.windowId = null;
  if (windowEl.dataset.type === 'terminal') appData.terminal.windowId = null;
}

function minimizeWindow(windowEl) {
  if (!windowEl) return;
  windowEl.style.display = 'none';
  if (!runningAppsContainer) return;
  const appIcon = runningAppsContainer.querySelector(`[data-window-id="${windowEl.id}"]`);
  if (appIcon) appIcon.classList.remove('active');
}

function maximizeWindow(windowEl) {
  if (!windowEl) return;
  const isMax = windowEl.classList.contains('maximized');
  if (isMax) {
    windowEl.classList.remove('maximized');
    windowEl.style.width = '';
    windowEl.style.height = '';
    windowEl.style.left = '';
    windowEl.style.top = '';
  } else {
    windowEl.classList.add('maximized');
    windowEl.style.width = '100%';
    windowEl.style.height = 'calc(100% - 40px)';
    windowEl.style.left = '0';
    windowEl.style.top = '0';
  }
  bringWindowToFront(windowEl);
}

function startDragging(e) {
  isDragging = true;
  currentDragWindow = e.target.closest('.window');
  if (!currentDragWindow) return;
  dragOffsetX = e.clientX - currentDragWindow.offsetLeft;
  dragOffsetY = e.clientY - currentDragWindow.offsetTop;
  bringWindowToFront(currentDragWindow);
}

function startResizing(e) {
  isResizing = true;
  currentResizeWindow = e.target.closest('.window');
  if (!currentResizeWindow) return;
  resizeStartX = e.clientX;
  resizeStartY = e.clientY;
  resizeStartWidth = currentResizeWindow.offsetWidth;
  resizeStartHeight = currentResizeWindow.offsetHeight;
  bringWindowToFront(currentResizeWindow);
}

function handleMouseMove(e) {
  if (isDragging && currentDragWindow) {
    const newX = e.clientX - dragOffsetX;
    const newY = e.clientY - dragOffsetY;
    currentDragWindow.style.left = `${newX}px`;
    currentDragWindow.style.top = `${newY}px`;
  }
  if (isResizing && currentResizeWindow) {
    const dx = e.clientX - resizeStartX;
    const dy = e.clientY - resizeStartY;
    currentResizeWindow.style.width = `${Math.max(250, resizeStartWidth + dx)}px`;
    currentResizeWindow.style.height = `${Math.max(150, resizeStartHeight + dy)}px`;
  }
}

function handleMouseUp() {
  isDragging = false;
  isResizing = false;
  currentDragWindow = null;
  currentResizeWindow = null;
}

// Unified createWindow: id, title, type, contentHtml, width, height
function createWindow(id, title, type, contentHtml, width = 600, height = 400) {
  if (!windowTemplate) {
    // Fallback: cria um elemento básico se template não existir
    const fallback = document.createElement('div');
    fallback.className = 'window';
    fallback.innerHTML = `
      <div class="window-title-bar">
        <div class="window-title">${title}</div>
        <div class="window-controls">
          <button class="minimize-btn">_</button>
          <button class="maximize-btn">[ ]</button>
          <button class="close-btn">X</button>
        </div>
      </div>
      <div class="window-content">${contentHtml}</div>
      <div class="resize-handle"></div>
    `;
    const newWindow = fallback;
    newWindow.id = id;
    newWindow.dataset.type = type;
    newWindow.style.display = 'flex';
    newWindow.style.position = 'absolute';
    newWindow.style.left = `${50 + Math.random() * 50}px`;
    newWindow.style.top = `${50 + Math.random() * 50}px`;
    newWindow.style.zIndex = ++zIndexCounter;
    newWindow.style.width = `${width}px`;
    newWindow.style.height = `${height}px`;

    desktop.appendChild(newWindow);
    openWindows.push(newWindow);

    attachWindowBasicListeners(newWindow);
    addAppToTaskbar(id, title);
    return newWindow;
  }

  // Quando windowTemplate é um <template>
  let newWindow;
  if (windowTemplate.content) {
    newWindow = windowTemplate.content.cloneNode(true).firstElementChild;
  } else {
    newWindow = windowTemplate.cloneNode(true);
  }
  newWindow.id = id;
  newWindow.dataset.type = type;
  newWindow.style.display = 'flex';
  newWindow.style.position = 'absolute';
  newWindow.style.left = `${50 + Math.random() * 50}px`;
  newWindow.style.top = `${50 + Math.random() * 50}px`;
  newWindow.style.zIndex = ++zIndexCounter;
  newWindow.style.width = `${width}px`;
  newWindow.style.height = `${height}px`;

  const titleEl = newWindow.querySelector('.window-title');
  if (titleEl) titleEl.textContent = title;
  const contentEl = newWindow.querySelector('.window-content');
  if (contentEl) contentEl.innerHTML = contentHtml;

  desktop.appendChild(newWindow);
  openWindows.push(newWindow);

  attachWindowBasicListeners(newWindow);
  addAppToTaskbar(id, title);
  return newWindow;
}

function attachWindowBasicListeners(newWindow) {
  const closeBtn = newWindow.querySelector('.close-btn');
  const minimizeBtn = newWindow.querySelector('.minimize-btn');
  const maximizeBtn = newWindow.querySelector('.maximize-btn');
  const titleBar = newWindow.querySelector('.window-title-bar');
  const resizeHandle = newWindow.querySelector('.resize-handle');

  if (closeBtn) closeBtn.addEventListener('click', () => closeWindow(newWindow));
  if (minimizeBtn) minimizeBtn.addEventListener('click', () => minimizeWindow(newWindow));
  if (maximizeBtn) maximizeBtn.addEventListener('click', () => maximizeWindow(newWindow));
  newWindow.addEventListener('mousedown', () => bringWindowToFront(newWindow));
  if (titleBar) titleBar.addEventListener('mousedown', startDragging);
  if (resizeHandle) resizeHandle.addEventListener('mousedown', startResizing);
}

// --- Menu Iniciar ---
function toggleStartMenu() {
  if (!startMenu) {
    if (!startMenuTemplate) return;
    startMenu = startMenuTemplate.content ? startMenuTemplate.content.cloneNode(true).firstElementChild : startMenuTemplate.cloneNode(true);
    startMenu.style.display = 'block';
    taskbar.appendChild(startMenu);

    startMenu.querySelectorAll('.start-menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const text = item.textContent.trim().toLowerCase();
        if (item.id === 'logout') {
          showMessage('Sistema encerrado.');
          setTimeout(hideMessage, 2000);
        } else if (text.includes('bloco de notas') || text === 'bloco de notas') {
          openNotepad();
        } else if (text.includes('meus documentos') || text === 'meus documentos') {
          openFolder();
        }
        if (startMenu) startMenu.style.display = 'none';
      });
    });

    setTimeout(() => {
      document.addEventListener('click', function closeMenu(e) {
        if (!startMenu.contains(e.target) && e.target !== startButton) {
          startMenu.style.display = 'none';
          document.removeEventListener('click', closeMenu);
        }
      });
    }, 0);
  } else {
    startMenu.style.display = startMenu.style.display === 'none' ? 'block' : 'none';
  }
}

// --- Application Specific Functions ---
function openNotepad() {
  if (appData.notepad.windowId && document.getElementById(appData.notepad.windowId)) {
    const existingWindow = document.getElementById(appData.notepad.windowId);
    if (existingWindow.style.display === 'none') existingWindow.style.display = 'flex';
    bringWindowToFront(existingWindow);
    return;
  }

  const notepadWindowId = `notepad-window-${Date.now()}`;
  const contentHtml = `
    <div class="notepad-toolbar">
      <button>Arquivo</button>
      <button>Editar</button>
      <button>Formatar</button>
      <button>Exibir</button>
      <button>Ajuda</button>
    </div>
    <textarea class="notepad-textarea" style="width:100%;height:calc(100% - 40px)">${appData.notepad.content}</textarea>
  `;

  const newNotepadWindow = createWindow(notepadWindowId, 'Bloco de Notas', 'notepad', contentHtml, 600, 400);
  appData.notepad.windowId = notepadWindowId;

  const textarea = newNotepadWindow.querySelector('.notepad-textarea');
  if (textarea) {
    textarea.addEventListener('input', (e) => {
      appData.notepad.content = e.target.value;
      localStorage.setItem('notepadContent', appData.notepad.content);
    });
    setTimeout(() => textarea.focus(), 100);
  }
}

function openFolder() {
  if (appData.folder.windowId && document.getElementById(appData.folder.windowId)) {
    const existingWindow = document.getElementById(appData.folder.windowId);
    if (existingWindow.style.display === 'none') existingWindow.style.display = 'flex';
    bringWindowToFront(existingWindow);
    return;
  }

  const folderWindowId = `folder-window-${Date.now()}`;
  let folderContentHtml = `
    <div class="folder-toolbar">
      <button>Arquivo</button><button>Editar</button><button>Exibir</button><button>Favoritos</button><button>Ferramentas</button><button>Ajuda</button>
    </div>
    <div class="address-bar"><span>Endereço: Meus Documentos</span></div>
    <div class="folder-content">
      <div class="folder-view-options">
        <button class="view-option active" data-view="icons">Ícones</button>
        <button class="view-option" data-view="list">Lista</button>
        <button class="view-option" data-view="details">Detalhes</button>
      </div>
      <div class="folder-items">`;

  appData.folder.items.forEach(item => {
    folderContentHtml += `
      <div class="folder-item" draggable="true">
        <img src="${item.icon}" alt="${item.name}">
        <span>${item.name}</span>
      </div>
    `;
  });

  folderContentHtml += `</div></div><div class="status-bar"><span>${appData.folder.items.length} objetos</span></div>`;

  const newFolderWindow = createWindow(folderWindowId, 'Meus Documentos', 'folder', folderContentHtml, 650, 420);
  appData.folder.windowId = folderWindowId;

  // add view option listeners after insertion
  const folderItemsContainer = document.getElementById(folderWindowId)?.querySelector('.folder-items') || desktop.querySelector(`#${folderWindowId} .folder-items`);
  const newWindowEl = document.getElementById(folderWindowId);
  if (newWindowEl) {
    newWindowEl.querySelectorAll('.view-option').forEach(option => {
      option.addEventListener('click', (e) => {
        newWindowEl.querySelectorAll('.view-option').forEach(btn => btn.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const view = e.currentTarget.dataset.view;
        const items = newWindowEl.querySelector('.folder-items');
        if (items) items.className = `folder-items view-${view}`;
      });
    });
  }
}

// --- Terminal implementation (single, integrated) ---
function openTerminal() {
  // If already open, bring to front
  if (appData.terminal.windowId && document.getElementById(appData.terminal.windowId)) {
    focusWindow(appData.terminal.windowId);
    return;
  }

  const id = `terminal-win-${Date.now()}`;
  const title = 'user@freebsd:~ % - Shell';
  const contentHtml = `
    <div class="terminal-output" style="flex:1;overflow:auto;padding:8px;background:#000;color:#0f0;font-family:monospace;">
      Bem-vindo ao FreeBSD (Simulador). Digite 'help' para comandos básicos.<br>
    </div>
    <div class="terminal-input-container" style="display:flex;align-items:center;padding:6px;background:#111;color:#0f0;font-family:monospace;">
      <span class="terminal-prompt" style="margin-right:8px">user@freebsd:~ %</span>
      <input type="text" class="terminal-input" style="flex:1;background:#111;color:#0f0;border:none;outline:none;font-family:monospace;">
    </div>
  `;

  const newWindow = createWindow(id, title, 'terminal', contentHtml, 650, 450);
  appData.terminal.windowId = id;

  const output = newWindow.querySelector('.terminal-output');
  const input = newWindow.querySelector('.terminal-input');
  const promptText = newWindow.querySelector('.terminal-prompt')?.textContent || '>';

  const appendLine = (html) => {
    output.innerHTML += `<div>${html}</div>`;
    output.scrollTop = output.scrollHeight;
  };

  // Focus input when window clicked/focused
  newWindow.addEventListener('click', () => input.focus());
  setTimeout(() => input.focus(), 100);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const command = input.value.trim();
      if (!command) {
        appendLine(`${promptText} `);
        input.value = '';
        return;
      }
      appendLine(`<span class="terminal-prompt">${promptText}</span> ${escapeHtml(command)}`);
      input.value = '';

      const result = processCommand(command);
      if (result === 'CLEAR_SCREEN') {
        output.innerHTML = `Bem-vindo ao FreeBSD (Simulador). Digite 'help' para comandos básicos.<br>`;
        output.scrollTop = output.scrollHeight;
        input.focus();
        return;
      }
      if (result === 'EXIT_TERMINAL') {
        // close terminal
        closeWindow(newWindow);
        return;
      }
      if (result) {
        appendLine(`<div class="command-output">${result.replace(/\n/g, '<br>')}</div>`);
      }
      output.scrollTop = output.scrollHeight;
      input.focus();
    }
  });

  // cleanup when window closed via close button
  newWindow.addEventListener('windowClosed', () => {
    appData.terminal.windowId = null;
  });
}

// --- Utility ---
function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

// --- Initialize the OS (single DOMContentLoaded) ---
document.addEventListener('DOMContentLoaded', () => {
  // Get DOM elements
  desktop = document.getElementById('desktop');
  taskbar = document.getElementById('taskbar');
  windowTemplate = document.getElementById('window-template');
  startMenuTemplate = document.getElementById('start-menu-template');
  notepadIcon = document.getElementById('notepad-icon');
  folderIcon = document.getElementById('folder-icon');
  terminalIcon = document.getElementById('terminal-icon');
  runningAppsContainer = document.getElementById('running-apps-container');
  currentTimeSpan = document.getElementById('current-time');
  startButton = document.getElementById('start-button');
  messageBox = document.getElementById('message-box');
  messageText = document.getElementById('message-text');
  closeMessageBoxBtn = document.getElementById('close-message-btn');
  terminalContentTemplate = document.getElementById('terminal-content-template');

  // Basic validation
  if (!desktop || !taskbar || !windowTemplate) {
    console.error('Elementos essenciais do DOM não encontrados. Verifique IDs: desktop, taskbar, window-template.');
    return;
  }

  // Set up event listeners
  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('mouseup', handleMouseUp);
  closeMessageBoxBtn?.addEventListener('click', hideMessage);
  messageBox?.addEventListener('click', (e) => { if (e.target === messageBox) hideMessage(); });

  notepadIcon?.addEventListener('dblclick', openNotepad);
  folderIcon?.addEventListener('dblclick', openFolder);
  terminalIcon?.addEventListener('dblclick', openTerminal);

  startButton?.addEventListener('click', (e) => { e.stopPropagation(); toggleStartMenu(); });

  // Initialize clock
  setInterval(updateCurrentTime, 1000);
  updateCurrentTime();

  console.log('Sistema operacional inicializado com sucesso!');
});

// Expose for debugging
window.openNotepad = openNotepad;
window.openFolder = openFolder;
window.openTerminal = openTerminal;
