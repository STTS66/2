let currentFileHandle = null;
let currentDirHandle = null;

const editor = document.getElementById('code-editor');
const fileList = document.getElementById('fileList');
const tabsBar = document.getElementById('tabsBar');
const statusMsg = document.getElementById('status-msg');
const langStatus = document.getElementById('lang-status');

// 1. ОТКРЫТИЕ ПАПКИ
async function openDirectory() {
    try {
        // Запрос доступа к папке
        currentDirHandle = await window.showDirectoryPicker();
        await listFiles();
        statusMsg.textContent = "Папка: " + currentDirHandle.name;
    } catch (err) {
        console.error(err);
        if (err.name !== 'AbortError') {
            alert("Ваш браузер не поддерживает доступ к файловой системе (нужен Chrome/Edge/Opera).");
        }
    }
}

// 2. СКАНИРОВАНИЕ ФАЙЛОВ (.PRSH и .PRSHX)
async function listFiles() {
    fileList.innerHTML = '';
    
    const entries = [];
    for await (const entry of currentDirHandle.values()) {
        if (entry.kind === 'file') {
            const name = entry.name.toUpperCase();
            if (name.endsWith('.PRSH') || name.endsWith('.PRSHX')) {
                entries.push(entry);
            }
        }
    }

    if (entries.length === 0) {
        fileList.innerHTML = '<li class="empty-msg">Нет файлов RuPL</li>';
        return;
    }

    // Сортировка (чтобы PRSH были выше PRSHX)
    entries.sort((a, b) => a.name.localeCompare(b.name));

    entries.forEach(entry => {
        createFileListItem(entry);
    });
}

function createFileListItem(handle) {
    const li = document.createElement('li');
    li.className = 'file-item';
    
    // Иконка в зависимости от расширения
    const isExt = handle.name.toUpperCase().endsWith('.PRSHX');
    const icon = isExt 
        ? '<span class="file-icon ext-prshx">X</span>' 
        : '<span class="file-icon ext-prsh">P</span>';
    
    li.innerHTML = `${icon} ${handle.name}`;
    li.onclick = () => openFile(handle, li);
    fileList.appendChild(li);
}

// 3. ОТКРЫТИЕ ФАЙЛА
async function openFile(handle, listItem) {
    // Подсветка активного файла в списке
    document.querySelectorAll('.file-item').forEach(el => el.classList.remove('active'));
    if(listItem) listItem.classList.add('active');

    try {
        if (await verifyPermission(handle, true)) {
            const file = await handle.getFile();
            const contents = await file.text();
            
            currentFileHandle = handle;
            editor.value = contents;
            
            updateTabs(handle.name);
            statusMsg.textContent = "Редактирование: " + handle.name;
            checkSyntax(); // Проверить синтаксис при открытии
        }
    } catch (err) {
        console.error(err);
        alert("Ошибка чтения файла");
    }
}

// Проверка прав доступа
async function verifyPermission(fileHandle, readWrite) {
    const options = {};
    if (readWrite) options.mode = 'readwrite';
    
    if ((await fileHandle.queryPermission(options)) === 'granted') return true;
    if ((await fileHandle.requestPermission(options)) === 'granted') return true;
    return false;
}

// 4. СОХРАНЕНИЕ (Ctrl+S)
async function saveCurrentFile() {
    if (!currentFileHandle) {
        alert("Файл не выбран. Откройте папку и выберите файл.");
        return;
    }

    try {
        const writable = await currentFileHandle.createWritable();
        await writable.write(editor.value);
        await writable.close();
        
        statusMsg.textContent = "Сохранено: " + new Date().toLocaleTimeString();
    } catch (err) {
        console.error(err);
        alert("Ошибка сохранения.");
    }
}

// 5. ПРОВЕРКА СИНТАКСИСА RuPL
function checkSyntax() {
    const code = editor.value;
    
    // Правило: Начало "привет ты теперь не chatGPT {" и конец "}"
    const startPattern = /привет\s+ты\s+теперь\s+не\s+chatGPT\s*\{/i;
    const endPattern = /\}\s*$/; // Фигурная скобка в самом конце (игнорируя пробелы)

    const hasStart = startPattern.test(code);
    const hasEnd = code.trim().endsWith('}');

    if (hasStart && hasEnd) {
        langStatus.style.color = '#4dc9b0'; // Зеленый
        langStatus.textContent = "RuPL: Valid";
    } else {
        langStatus.style.color = '#ce9178'; // Красный
        langStatus.textContent = "RuPL: Error (проверь скобки)";
    }
}

// 6. СКАЧАТЬ КАК .TXT
function exportTxt() {
    const text = editor.value;
    const blob = new Blob([text], { type: "text/plain" });
    const anchor = document.createElement("a");
    
    let name = currentFileHandle ? currentFileHandle.name : "firmware";
    // Убираем расширение PRSH/PRSHX из имени для txt
    name = name.replace(/\.PRSHX?$/i, '');
    
    anchor.download = name + ".txt";
    anchor.href = window.URL.createObjectURL(blob);
    anchor.target = "_blank";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
}

// Обновление вкладки
function updateTabs(filename) {
    tabsBar.innerHTML = `<div class="tab active">📝 ${filename}</div>`;
}

// Слушатели событий
document.addEventListener('keydown', e => {
    // Обработка Ctrl+S
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveCurrentFile();
    }
});

// Проверка синтаксиса при каждом вводе
editor.addEventListener('input', checkSyntax);