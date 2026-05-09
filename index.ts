import puppeteerInit, { setupPopupHandler } from './puppertier-init';
import path from 'path';
import os from 'os';
import { Page } from 'puppeteer-core';

const usuario = 'josedsolano';
const contrasena = '2NPgg1vUtvCGdj';
const selectOption = 'siempre';

async function main() {
    const cacheDir = path.join(os.homedir(), '.my-app', 'browser-cache');
    const { browser, downloadPath } = await puppeteerInit({
        baseCacheBrowser: cacheDir
    });

    console.log('📁 Archivos descargados irán a:', downloadPath);

    const page = await browser.newPage();

    // Interceptar window.open antes de cargar cualquier página
    await page.evaluateOnNewDocument(() => {
        window.open = (url) => {
            // @ts-ignore
            window.location.href = url ?? '';
            return window;
        };
    });

    await page.evaluateOnNewDocument(() => {
        window.addEventListener('DOMContentLoaded', () => {
            if ((window as any).__alertInterval) clearInterval((window as any).__alertInterval);
            (window as any).__alertInterval = setInterval(() => {
                try {
                    const tdElement = window.frames[1]?.frames[1]?.document.querySelector('td.text_blanco');
                    if (tdElement?.textContent?.trim() === 'Alerta') {
                        clearInterval((window as any).__alertInterval);
                        window.history.back();
                    }
                } catch { }
            }, 1000);
        });
    });

    // @ts-ignore
    page.on('dialog', async (dialog) => {
        console.log('💬 Dialog detectado:', dialog.type(), '-', dialog.message());
        await dialog.accept(); // equivale a click en "Aceptar"
        // await dialog.dismiss(); // equivale a cancelar
    });


    // Registrar el handler de popups pasando page ya definido
    setupPopupHandler(browser, page);

    console.log("Cargando enlace de pagina");
    
    
    await page.goto(
        'https://estudiante.uts.edu.co/uts/hermesoft/vortal/iniciarSesion.jsp',
        { waitUntil: 'networkidle2' }
    );
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log("Pagina cargada, iniciando sesión...");
    
    // Acceder al frame y llenar el formulario
    // const mainFrame = page.frames().find(f => f.name() === 'mainFrame');
    // if (!mainFrame) throw new Error('❌ Frame mainFrame no encontrado');
    
    // await mainFrame.waitForSelector('#loginUsuario');
    // await mainFrame.type('#loginUsuario', usuario);
    // await mainFrame.type('#password', contrasena);
    // await mainFrame.click('#btn-login');
    
    
    // @ts-ignore
    await page.evaluate((usuario, contrasena) => {
        // @ts-ignore
        const usernameInput = window.frames['mainFrame'].document.querySelector('#loginUsuario')
        // @ts-ignore
        const passwordInput = window.frames['mainFrame'].document.querySelector('#password');
        // @ts-ignore
        const loginButton = window.frames['mainFrame'].document.querySelector('#btn-login');
        
        // @ts-ignore
        if (usernameInput) usernameInput.value = usuario;
        // @ts-ignore
        if (passwordInput) passwordInput.value = contrasena;
        // @ts-ignore
        if (loginButton) loginButton.click();
        
    }, usuario, contrasena);
    
    console.log("Session iniciada, esperando a que se cargue la página principal...")
    ;

    await page.waitForFunction(
        async () => {
            const test1 = window.frames[1]?.frames[1]?.document.querySelector('img[src="images_011/galeria/arc_2.img"]')
            await new Promise(resolve => setTimeout(resolve, 1000));
            const test2 = window.frames[1]?.frames[1]?.document.querySelector('img[src="images_011/galeria/arc_2.img"]')
            return test1 && test2
        },
        { timeout: 30000 }
    );


    console.log('✅ Login exitoso, navegando a la página de calificaciones...');

    await page.evaluate(() => {
        // @ts-ignore
        window.frames[1]?.frames[1]?.document.querySelector('img[src="images_011/galeria/arc_15.img"]')?.click();
    });

    console.log('✅ Ingeso exitoso a evaluacion docente...');



    await page.waitForFunction(
        () => window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_eva.gif"]'),
        { timeout: 30000 }
    );

    console.log("Elemento seleccion de evaluacion ...");


    await page.evaluate(async () => {
        // @ts-ignore
        window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_eva.gif"]')?.click();
    });

    console.log('✅ Ingeso exitoso seleccion de docente...');

    await page.waitForFunction(
        () => window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_ede.gif"]'),
        { timeout: 30000 }
    );
    await page.evaluate(async () => {
        // @ts-ignore
        window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_ede.gif"]')?.click();
    });

    console.log('✅ Acceso a lista de evaluaciones...');

    await page.waitForFunction(
        () => window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('input'),
        { timeout: 30000 }
    );

    await page.evaluate(() => {
        // @ts-ignore
        window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('input').click()
    });

    const numMaterias: number = await getMaterias(page);

    await new Promise(resolve => setTimeout(resolve, 100));

    // await evaluateOnMateria(2, page);
    
    for (let i = 0; i < numMaterias; i++) {
        await evaluateOnMateria(i, page, numMaterias);
    }
    
    console.log("Materias calificadas");

    await new Promise(resolve => setTimeout(resolve, 2000));
    await page.close();
    await browser.close();

}

main().catch(err => {
    console.error('❌ Error en la aplicación:', err);
    process.exit(1);
});


async function getMaterias(page: Page): Promise<number> {
    await new Promise(resolve => setTimeout(resolve, 2000));
    return await page.evaluate(() => {
        return window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input').length;
    }) as unknown as number;
}

async function evaluateOnMateria(input_index: number, page: Page, numMaterias: number): Promise<void> {
    const materia =  await page.evaluate(async (index) => {
        try {

            while (!window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index]) {
                // @ts-ignore
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('input').click()
                await new Promise(resolve => setTimeout(resolve, 500));
            }
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].click();
            while (!window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].checked) {
                await new Promise(resolve => setTimeout(resolve, 300));
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].click();
                await new Promise(resolve => setTimeout(resolve, 300));
            }




            while (window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[12].querySelectorAll('input').length == 0) {
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].click();
                await new Promise(resolve => setTimeout(resolve, 500));
            }
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[12].querySelectorAll('input')[0].click();
            while (!window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[12].querySelectorAll('input')[0].checked) {
                await new Promise(resolve => setTimeout(resolve, 300));
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[12].querySelectorAll('input')[0].click();
                await new Promise(resolve => setTimeout(resolve, 300));
            }

            while (window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[14].querySelectorAll('input').length == 0) {
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[12].querySelectorAll('input')[0].click();
                await new Promise(resolve => setTimeout(resolve, 500));
            }
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[14].querySelectorAll('input')[0].click();
            while (!window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[14].querySelectorAll('input')[0].checked) {
                await new Promise(resolve => setTimeout(resolve, 300));
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[14].querySelectorAll('input')[0].click();
                await new Promise(resolve => setTimeout(resolve, 300));
            }

            while (window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[16].querySelectorAll('input').length == 0) {
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[14].querySelectorAll('input')[0].click();
                await new Promise(resolve => setTimeout(resolve, 500));
            }
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[16].querySelectorAll('input')[0].click();
            while (!window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[16].querySelectorAll('input')[0].checked) {
                await new Promise(resolve => setTimeout(resolve, 300));
                window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[16].querySelectorAll('input')[0].click();
                await new Promise(resolve => setTimeout(resolve, 300));
            }

        } catch (error) {
            alert("Error al seleccionar materia, intentando nuevamente...");
        }

        try {
            if (!window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].checked) window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].click();
            await new Promise(resolve => setTimeout(resolve, 500));
            const initApp = numMaterias + 1
            for (let i = initApp; i < initApp + 4; i++) {
                const element = window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('input')
                // @ts-ignore
                if (!element.checked) {
                    // @ts-ignore
                    element.click();
                }
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        } catch (error) {
        }

        await new Promise(resolve => setTimeout(resolve, 800));

        try {
            if (!window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].checked) window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].click();
            await new Promise(resolve => setTimeout(resolve, 500));
            const initApp = numMaterias + 1
            for (let i = initApp; i < initApp + 4; i++) {
                const element = window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('input')
                // @ts-ignore
                if (!element.checked) {
                    // @ts-ignore
                    element.click();
                }
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        } catch (error) {
        }

        try {
            // @ts-ignore 
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="/uts/hermesoft/evaluacion/images_001/hms_con.gif"]')?.click();
        } catch (err) { }

        try {
            // @ts-ignore
            const textoMateria = window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[10].querySelectorAll('input')[index].parentElement.parentElement.querySelectorAll('td')[2].innerText
            console.log("Calificando materia: ", textoMateria);
            return textoMateria;
        } catch (error) {
            console.error("❌ Error al obtener el nombre de la materia:", error);
        }
    }, input_index);

    console.log("Calificando Materia: ", materia);
    


    await page.waitForFunction(
        () => window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="/uts/hermesoft/evaluacion/archivos/archivo_23.png"]'),
        { timeout: 30000 }
    );

    await new Promise(resolve => setTimeout(resolve, 500));


    const SeccionEvaluada = await page.evaluate(async () => {
        try {
            const seccion = window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_con.gif"]')
            if (seccion) {
                // @ts-ignore
                seccion.click();
                return true;
            } else {
                return false;
            }
        } catch (error) {
            return false;
        }
    });

    if (!SeccionEvaluada) {
        await retornar();
        return;
    }

    // ------------------

    await new Promise(resolve => setTimeout(resolve, 600));
    const cuestions = await getCuestions(page);
    for (let i = 0; i < cuestions; i++) {
        await SelectOption(page, selectOption);
        await evaluateOnNextPage(page);
    }

    await new Promise(resolve => setTimeout(resolve, 600));
    page.evaluate(() => {
        // @ts-ignore
        window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_evl_ter.gif"]').click()
    })

    await new Promise(resolve => setTimeout(resolve, 600));

    page.evaluate(() => {
        // @ts-ignore
        window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_fin.gif"]').click()
    })

    await retornar()
    async function retornar() {

        // -------------------------------------------------------
        await new Promise(resolve => setTimeout(resolve, 600));
        await page.waitForFunction(
            () => window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_eva_m.gif"]'),
            { timeout: 30000 }
        );
        page.evaluate(() => {
            // @ts-ignore
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_eva_m.gif"]').click()
        })
        // -------------------------------------------------------


        // -------------------------------------------------------
        await new Promise(resolve => setTimeout(resolve, 600));
        await page.waitForFunction(
            () => window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_ede.gif"]'),
            { timeout: 30000 }
        );
        page.evaluate(() => {
            // @ts-ignore
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_ede.gif"]').click()
        })
        // -------------------------------------------------------


        // -------------------------------------------------------
        await new Promise(resolve => setTimeout(resolve, 600));
        await page.waitForFunction(
            () => window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('input'),
            { timeout: 30000 }
        );

        await page.evaluate(() => {
            // @ts-ignore
            window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('input').click()
        });

        // ----------------------------------------------------
    }


}

async function getCuestions(page: Page): Promise<number> {
    return await page.evaluate(() => {
        return window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[7].querySelectorAll('tr')[1].querySelectorAll('td')[1].innerText.split('DE')[1].trim();
    }) as unknown as number;
}

async function evaluateOnNextPage(page: Page): Promise<boolean> {
    const result = await page.evaluate(() => {
        const nextButton = window.frames[1]?.frames[1]?.frames[1]?.document.querySelector('img[src="../images_001/hms_evd_evl_sig.gif"]');
        if (nextButton) {
            // @ts-ignore
            nextButton.click();
            return true;
        } else {
            return false;
        }
    }) as unknown as boolean;
    await new Promise(resolve => setTimeout(resolve, 800));
    return result;
}

async function SelectOption(page: Page, optionSelector: string): Promise<void> {
    await page.evaluate(async (optionSelector) => {
        const options = window.frames[1]?.frames[1]?.frames[1]?.document.querySelectorAll('table')[8].querySelectorAll('input');
        console.log(options, { optionSelector });

        for (const option of options) {
            // @ts-ignore
            const inTextElement = option.parentNode.parentNode.querySelector('p').innerText.toLowerCase().trim();
            if (inTextElement == optionSelector.toLowerCase().trim()) {
                console.log("opcion encontrada");
                option.click();
                break;
            }
        }
        await new Promise(resolve => setTimeout(resolve, 400));

        for (const option of options) {
            // @ts-ignore
            const inTextElement = option.parentNode.parentNode.querySelector('p').innerText.toLowerCase().trim();
            if (inTextElement == optionSelector.toLowerCase().trim()) {
                console.log("opcion encontrada");
                option.click();
                break;
            }
        }
    }, optionSelector);
    await new Promise(resolve => setTimeout(resolve, 400));
}