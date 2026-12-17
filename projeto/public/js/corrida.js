const slider = document.getElementById("slider");
const confirmButton = document.getElementById("confirm");
const corrida = document.getElementById("corrida");

let isSlidOut = false;

slider.addEventListener("click", () => {
    corrida.classList.remove("slide-in", "slide-out");

    if (isSlidOut) {
        corrida.classList.add("slide-in");
    } else {
        corrida.classList.add("slide-out");
    }

    isSlidOut = !isSlidOut;
});

confirmButton.addEventListener("click", () => {
    corrida.classList.remove("slide-in", "slide-out");

    corrida.classList.add("slide-out");

    isSlidOut = true;
});