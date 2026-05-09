import puppeteer from 'puppeteer-core';
import { addExtra } from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs';
import os from 'os';

// Al final de puppetier-init.ts
import type { Browser, Page } from 'puppeteer-core';

const puppeteerExtra = addExtra(puppeteer);
puppeteerExtra.use(StealthPlugin());


/**
 * Obtiene la ruta del ejecutable de Chrome bundleado con puppeteer.
 * Usa el binario descargado por puppeteer automáticamente.
 */
function getChromePath(): string {
  // Usa el binario descargado por puppeteer (node_modules/.local-chromium o cache de puppeteer)
  // puppeteer-core no descarga Chrome, así que se busca en ubicaciones comunes
  // o se puede usar `puppeteer` (no core) para obtenerlo automáticamente.
  //
  // Opción 1: Si usas `puppeteer` (no puppeteer-core), puedes hacer:
  //   import puppeteer from 'puppeteer';
  //   return puppeteer.executablePath();
  //
  // Opción 2: Ruta explícita según SO (para puppeteer-core con Chrome descargado manualmente)
  const platform = process.platform;

  // Intenta obtener el ejecutable desde puppeteer si está disponible
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pptr = require('puppeteer');
    const execPath = pptr.executablePath();
    if (execPath && fs.existsSync(execPath)) {
      console.log('✅ Usando Chrome de puppeteer:', execPath);
      return execPath;
    }
  } catch {
    // puppeteer no está instalado, continuar con fallback
  }

  // Fallback: rutas de Chrome según sistema operativo
  const fallbackPaths: Record<string, string[]> = {
    win32: [
      path.join(process.cwd(), 'chrome-win64', 'chrome.exe'),
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ],
    darwin: [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      path.join(process.cwd(), 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
    ],
    linux: [
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/usr/bin/chromium',
      path.join(process.cwd(), 'chrome-linux', 'chrome'),
    ],
  };

  const paths = fallbackPaths[platform] ?? [];
  for (const p of paths) {
    if (fs.existsSync(p)) {
      console.log('✅ Chrome encontrado en:', p);
      return p;
    }
  }

  throw new Error(
    `No se encontró Chrome en ninguna ruta conocida para la plataforma "${platform}". ` +
    `Instala puppeteer (no puppeteer-core) o coloca el binario en: ${paths[0]}`
  );
}

/**
 * Devuelve la ruta de descargas de la aplicación.
 * En modo standalone se usa la carpeta de documentos del usuario o una ruta configurable.
 */
export function getDownloadPath(customPath?: string): string {
  const downloadPath = customPath ?? path.join(
    os.homedir(),
    'Documents',
    'AppSoporteProspectos',
    'ASP_APP',
    'downloads'
  );

  if (!fs.existsSync(downloadPath)) {
    fs.mkdirSync(downloadPath, { recursive: true });
  }

  console.log('📥 Ruta de descargas:', downloadPath);
  return downloadPath;
}

export interface PuppeteerInitOptions {
  /** Ruta del directorio de caché del navegador (perfil de usuario). */
  baseCacheBrowser: string;
  /** Ruta personalizada de descargas (opcional). */
  downloadPath?: string;
  /** Ruta explícita al ejecutable de Chrome (opcional, sobreescribe detección automática). */
  executablePath?: string;
}

export default async function puppeteerInit(options: PuppeteerInitOptions) {
  const { baseCacheBrowser, downloadPath: customDownloadPath, executablePath: customExec } = options;

  const executablePath = customExec ?? getChromePath();
  const downloadPath = getDownloadPath(customDownloadPath);

  console.log('='.repeat(50));
  console.log('🌐 Iniciando Chrome desde:', executablePath);
  console.log('📁 Cache Browser Dir:', baseCacheBrowser);
  console.log('🔍 process.cwd():', process.cwd());
  console.log('🔍 os.homedir():', os.homedir());
  console.log('='.repeat(50));

  try {
    const browser = await puppeteerExtra.launch({
      headless: false,
      userDataDir: baseCacheBrowser,
      executablePath: executablePath,
      ignoreDefaultArgs: ['--enable-automation'],
      protocolTimeout: 180000,
      args: [
        '--force-dark-mode',
        '--enable-features=WebUIDarkMode',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-infobars',
        '--window-position=0,0',
        '--ignore-certificate-errors',
        '--ignore-certificate-errors-spki-list',
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        `--download-default-directory=${downloadPath}`,
      ],
      defaultViewport: { width: 1366, height: 768 }
    });

    console.log('✅ Browser iniciado correctamente');

    const browserTarget = await browser.target();
    const browserClient = await browserTarget.createCDPSession();


    await browserClient.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: downloadPath,
      eventsEnabled: true,
    });

    interface DownloadEvent {
      guid?: string;
      state?: string;
      suggestedFilename: string;
      url?: string;
      mimeType?: string;
      totalBytes?: number;
    }

    browserClient.on('Browser.downloadWillBegin', (event: DownloadEvent) => {
      console.log(`⬇️  Descarga iniciada: ${event.suggestedFilename}`);
      console.log(`📁 Destino: ${downloadPath}`);
    });

    browserClient.on('Browser.downloadProgress', (event: DownloadEvent) => {
      if (event.state === 'completed') {
        console.log(`✅ Descarga completada: ${event.guid}`);
      } else if (event.state === 'canceled') {
        console.warn(`⚠️  Descarga cancelada: ${event.guid}`);
      }
    });

    console.log(`📥 Ruta de descargas configurada: ${downloadPath}`);

    // Cerrar pestañas extra y resetear la primera
    const pages = await browser.pages();
    for (let i = 1; i < pages.length; i++) {
      try {
        if (!pages[i].isClosed()) {
          await pages[i].close();
        }
      } catch {
        console.warn(`⚠️  No se pudo cerrar la página ${i}, ya estaba cerrada`);
      }
    }

    try {
      if (!pages[0].isClosed()) {
        await pages[0].goto('about:blank');
      }
    } catch {
      console.warn('⚠️  No se pudo navegar a about:blank en la página principal');
    }

    return { browser, downloadPath };
  } catch (error) {
    console.error('❌ Error al iniciar Chrome:', error);
    throw error;
  }
}


export function setupPopupHandler(browser: Browser, page: Page) {
  browser.on('targetcreated', async (target) => {
    if (target.type() !== 'page') return;

    const popup = await target.page();
    if (!popup) return;

    await popup.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {});
    const url = popup.url();

    if (!url || url === 'about:blank' || url === 'about:newtab') {
      console.log('⏭️  Ignorando pestaña vacía');
      return;
    }

    console.log('🪟 Nueva pestaña abierta:', url);

    await popup.evaluateOnNewDocument(() => {
      window.open = (url) => {
        // @ts-ignore
        window.location.href = url ?? '';
        return window;
      };
    }).catch(() => {});

    await popup.bringToFront().catch(() => {});
    console.log('✅ Pestaña lista:', await popup.title().catch(() => url));
  });
}
