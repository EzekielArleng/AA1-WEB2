function loadBg() {
    // o background
    var svg = document.getElementById("bg");

    // width e height
    const width = svg.clientWidth;
    const height = svg.clientHeight;

    // o futuro innerHtml
    let str = "";

    for (let i = -100; i < height + 200; i += 300) {
        let d = `M -100 ${i} `

        for (let j = -100; j < width + 500; j += 600) {
            d += 'q 150 -200 300 0 q 150 200 300 0 '
        }

        str += `<path class="estrada" d="${d}"/>`
        str += `<path class="estrada_linha" d="${d}"/>`
    }

    svg.innerHTML = str
}

// O primeiro passo seria isso aqui: criar a Fetch API que busca no back-end a página retornada por /main
const loginPage = document.getElementById("login-page");
const loginForm = document.getElementById("flex-container");
const mapPage = document.getElementById("map-page");

function loadStylesheet(linkElement) {
    const href = new URL(
        linkElement.getAttribute("href"),
        window.location.href
    ).href;

    const alreadyLoaded = [...document.querySelectorAll('link[rel="stylesheet"]')]
        .some(link => link.href === href);

    if (alreadyLoaded) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const link = linkElement.cloneNode(true);

        link.onload = resolve;
        link.onerror = () => reject(
            new Error(`Erro ao carregar CSS: ${href}`)
        );

        document.head.appendChild(link);
    });
}


function loadScript(scriptElement) {
    const src = new URL(
        scriptElement.getAttribute("src"),
        window.location.href
    ).href;

    console.log("Tentando carregar:", src);

    const alreadyLoaded = [...document.scripts]
        .some(script => script.src === src);

    if (alreadyLoaded) {
        console.log("Script já carregado:", src);
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const script = document.createElement("script");

        script.src = src;
        script.async = false;

        script.onload = () => {
            console.log("Script carregado com sucesso:", src);
            resolve();
        };

        script.onerror = () => {
            console.error("Falha ao carregar o script:", src);
            reject(new Error(`Erro ao carregar JavaScript: ${src}`));
        };

        document.body.appendChild(script);
    });
}


async function mountMapPage(html) {
    const parser = new DOMParser();
    const parsedHTML = parser.parseFromString(html, "text/html");

    console.log("HTML recebido:", parsedHTML);

    console.log(
        "Scripts encontrados:",
        [...parsedHTML.querySelectorAll("script")].map(script => ({
            src: script.getAttribute("src"),
            defer: script.defer,
            type: script.type
        }))
    );

    const navbar = parsedHTML.querySelector("#flex-navbar");
    const map = parsedHTML.querySelector("#map");

    if (!navbar || !map) {
        throw new Error("O HTML recebido não contém os elementos do mapa.");
    }

    // Insere os elementos no documento principal.
    mapPage.replaceChildren(
        document.importNode(navbar, true),
        document.importNode(map, true)
    );

    // Carrega os CSS na ordem em que aparecem no main.html.
    for (const link of parsedHTML.querySelectorAll(
        'link[rel="stylesheet"][href]'
    )) {
        await loadStylesheet(link);
    }

    loginPage.hidden = true;
    mapPage.hidden = false;

    // Carrega os scripts na ordem em que aparecem no main.html.
    for (const script of parsedHTML.querySelectorAll("script[src]")) {
        await loadScript(script);
    }
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    // Ativa animação de loading
    document.getElementById("loading").classList.add("opaque");

    const formData = new URLSearchParams(new FormData(loginForm));

    try {
        const response = await fetch("/main", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: formData.toString()
        });

        const responseText = await response.text();

        if (!response.ok) {
            throw new Error(responseText);
        }

        await mountMapPage(responseText);

        
    } catch (error) {
        console.error("Erro durante o login:", error);
        alert(error.message);
    } finally {
        // Desativa animação de loading
        document.getElementById("loading").classList.remove("opaque");
    }
});

window.addEventListener("load", loadBg);
window.addEventListener("resize", loadBg);