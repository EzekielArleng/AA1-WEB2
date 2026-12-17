// Variáveis para o Leaflet/OpenStreetMap
let originLatitude = null;
let originLongitude = null;
let destLatitude = 0;
let destLongitude = 0;
let originMarker = null;
let destMarker = null;
let routingControl = null;

// Variáveis dos elementos HTML
let map = null;
const locateButton = document.getElementById("locate-button");
const origin = document.getElementById("origin");
const dest = document.getElementById("dest");
const rideButton = document.getElementById("ride-button");

// Função de gerar mapa para quando o sistema é inicializado
// Função que pega a originLatitude e a originLongitude atuais
// Função que gera o endereço de partida baseado na originLatitude e originLongitude atuais
// Função que cri

function formatAddress(address) {
    if(!address) return "";
    return [
        address.road,
        address.house_number,
        address.suburb || address.neighbourhood,
        address.city || address.town || address.village || address.municipality,
        address.state,
        address.postcode
    ].filter(Boolean).join(", ");
}

async function generateAddress(o = true) {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({
        format: "jsonv2",
        lat: String(o ? originLatitude : destLatitude),
        lon: String(o ? originLongitude : destLongitude),
        zoom: "18",
        addressdetails: "1"
    });

    const response = await fetch(url, {
        headers: { "Accept": "application/json" }
    });

    if (!response.ok) {
        throw new Error("O serviço de endereços não respondeu corretamente.");
    }

    const data = await response.json();
    return formatAddress(data.address) || data.display_name || "";
}

async function geocodeAddress(query) {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.search = new URLSearchParams({
        q: query,
        format: "jsonv2",
        limit: "1",
        addressdetails: "1"
    });

    const response = await fetch(url, {
        headers: { "Accept": "application/json" }
    });

    if (!response.ok) {
        throw new Error("Não foi possível consultar o endereço.");
    }

    const results = await response.json();
    
    return results[0];
}

function setMapView(o = true) {
    if (o) {
        map.setView([ originLatitude, originLongitude ], 18);
    } else {
        map.setView([destLatitude, destLongitude], 18);
    }
}

async function locateClick() {
    document.getElementById("loading").classList.add("opaque");

    navigator.geolocation.getCurrentPosition(async (pos) => {
        originLatitude = pos.coords.latitude;
        originLongitude = pos.coords.longitude;
    });

    setMapView(true);

    originMarker.setLatLng([originLatitude, originLongitude]);

    origin.value = await generateAddress(true);

    document.getElementById("loading").classList.remove("opaque");
}

async function setOrigin() {
    document.getElementById("loading").classList.add("opaque");

    const results = await geocodeAddress(origin.value);

    originLatitude = Number(results.lat);
    originLongitude = Number(results.lon);

    originMarker.setLatLng([originLatitude, originLongitude]);

    setMapView(true);

    document.getElementById("loading").classList.remove("opaque");
}

async function setDest() {
    document.getElementById("loading").classList.add("opaque");

    const results = await geocodeAddress(dest.value);

    destLatitude = Number(results.lat);
    destLongitude = Number(results.lon);

    if (destMarker) {
        destMarker.setLatLng([destLatitude, destLongitude])
    } else {
        destMarker = L.marker([destLatitude, destLongitude]).addTo(map);
    }

    setMapView(false);

    document.getElementById("loading").classList.remove("opaque");
}

function drawRoute() {
    return new Promise((resolve, reject) => {
        const coordinates = [
            originLatitude,
            originLongitude,
            destLatitude,
            destLongitude
        ];

        if (!coordinates.every(Number.isFinite)) {
            reject(new Error("Coordenadas inválidas."));
            return;
        }

        const start = L.latLng(originLatitude, originLongitude);
        const end = L.latLng(destLatitude, destLongitude);

        if (!map) {
            reject(new Error("O mapa ainda não foi inicializado."));
            return;
        }

        const onRouteFound = (event) => {
            routingControl.off("routingerror", onRouteError);

            const route = event.routes[0];

            resolve({
                distance: route.summary.totalDistance,
                duration: route.summary.totalTime
            });
        };

        const onRouteError = (event) => {
            routingControl.off("routesfound", onRouteFound);

            reject(new Error(
                event.error?.message || "Erro ao calcular a rota."
            ));
        };

        const options = {
            waypoints: [start, end],

            router: L.Routing.osrmv1({
                serviceUrl: 'https://router.project-osrm.org/route/v1'
            }),

            addWaypoints: false,
            routeWhileDragging: false,
            draggableWaypoints: false
        };

        if (!routingControl) {
            routingControl = L.Routing.control(options);
        }

        routingControl.once("routesfound", onRouteFound);
        routingControl.once("routingerror", onRouteError);

        if (!routingControl._map) {
            routingControl.addTo(map);
        } else {
            routingControl.setWaypoints([start, end]);
        }
    });
}

function formatDistance(meters) {
    return `${(meters / 1000).toFixed(2)} km`;
}

function formatDuration(seconds) {
    const totalSeconds = Math.round(seconds);

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const remainingSeconds = totalSeconds % 60;

    return [
        hours,
        minutes,
        remainingSeconds
    ].map(value => String(value).padStart(2, "0")).join(":");
}

function calculatePrice(meters) {
    // Valores meramente ilustrativos.
    const baseFare = 5.00;
    const pricePerKm = 2.00;

    const kilometers = meters / 1000;

    return baseFare + kilometers * pricePerKm;
}

async function requestRide(route) {
    const distance = formatDistance(route.distance);
    const duration = formatDuration(route.duration);

    const price = calculatePrice(route.distance).toLocaleString(
        "pt-BR",
        {
            style: "currency",
            currency: "BRL"
        }
    );

    const formData = new URLSearchParams({
        origin: origin.value,
        dest: dest.value,
        distance: distance,
        price: price,
        duration: duration
    });

    const response = await fetch("/corrida", {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: formData.toString()
    });

    if (!response.ok) {
        throw new Error("Não foi possível solicitar a corrida.");
    }

    return await response.text();
}


async function mountRidePage(html) {
    const parser = new DOMParser();
    const parsedHTML = parser.parseFromString(html, "text/html");

    const ridePanel = parsedHTML.querySelector("#corrida");

    if (!ridePanel) {
        throw new Error("O HTML recebido não contém o painel da corrida.");
    }

    // Cria um espaço para o painel dentro da SPA.
    let ridePage = document.getElementById("ride-page");

    if (!ridePage) {
        ridePage = document.createElement("div");
        ridePage.id = "ride-page";
        mapPage.appendChild(ridePage);
    }

    // Insere o painel.
    ridePage.replaceChildren(
        document.importNode(ridePanel, true)
    );

    // Carrega os estilos.
    for (const link of parsedHTML.querySelectorAll(
        'link[rel="stylesheet"][href]'
    )) {
        await loadStylesheet(link);
    }

    // Carrega os scripts depois de inserir o HTML.
    for (const script of parsedHTML.querySelectorAll("script[src]")) {
        await loadScript(script);
    }
}

if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(async (pos) => {
        originLatitude = pos.coords.latitude;
        originLongitude = pos.coords.longitude;

        map = L.map('map').setView([ originLatitude, originLongitude ], 18);

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(map);

        originMarker = L.marker([originLatitude, originLongitude]).addTo(map);

        origin.value = await generateAddress(true);
    });
} else {
    map.innerHTML = "Ops! Seu navegador não suporta geolocalização!";
    locateButton.disabled = true;
    rideButton.disabled = true;
}

locateButton.addEventListener("click", locateClick);
origin.addEventListener("focusout", setOrigin);
dest.addEventListener("focusout", setDest);

rideButton.addEventListener("click", async (e) => {
    e.preventDefault();

    const loading = document.getElementById("loading");

    loading.classList.add("opaque");

    try {
        // 1. Obtém as coordenadas dos endereços.
        await setOrigin();
        await setDest();

        // 2. Calcula a rota e aguarda o resultado.
        const route = await drawRoute();

        // 3. Envia os dados para o Express.
        const html = await requestRide(route);

        // 4. Insere a página da corrida na SPA.
        await mountRidePage(html);

    } catch (error) {
        console.error("Erro ao solicitar corrida:", error);
        alert(error.message);

    } finally {
        loading.classList.remove("opaque");
    }
});

