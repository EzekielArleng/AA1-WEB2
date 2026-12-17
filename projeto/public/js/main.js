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
    document.getElementById("loading").classList.add("opaque");

    const start = L.latLng(
        Number(originLatitude),
        Number(originLongitude)
    );

    const end = L.latLng(
        Number(destLatitude),
        Number(destLongitude)
    );

    // Verifica se as coordenadas são válidas
    if (![originLatitude, originLongitude,
        destLatitude, destLongitude].every(
            value => Number.isFinite(Number(value))
        )) {
        throw new Error("Coordenadas inválidas.");
    }

    // Cria o controle somente na primeira execução
    if (!routingControl) {
        routingControl = L.Routing.control({
            waypoints: [start, end],

            router: L.Routing.osrmv1({
                serviceUrl: 'https://router.project-osrm.org/route/v1'
            }),

            addWaypoints: false,
            routeWhileDragging: false,
            draggableWaypoints: false
        }).addTo(map);

    } else {
        // Atualiza os pontos caso o controle já exista
        routingControl.setWaypoints([start, end]);
    }

    document.getElementById("loading").classList.remove("opaque");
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

    document.getElementById("loading").classList.add("opaque");

    try {
        await setOrigin();
        await setDest();

        drawRoute();

        document.getElementById("loading").classList.remove("opaque");

    } catch (error) {
        console.error("Erro ao calcular rota:", error);
    }
});
