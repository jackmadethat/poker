const inputRange = document.getElementById("raiseslider");
const inputAmount = document.getElementById("raiseamount");
const raiseButton = document.getElementById("btn_Raise");
const raiseButtonFront = document.getElementById("btn_RaiseFront");

const activeColor = "#4bcd16";
const inactiveColor = "#266919";

inputRange.addEventListener("input", function() {
    const ratio = (this.value - this.min) /
                  (this.max - this.min) * 100;

    this.style.background = `linear-gradient(
        90deg,
        ${activeColor} ${ratio}%,
        ${inactiveColor} ${ratio}%
    )`;

    inputAmount.value = this.value;

    const isZero = Number(this.value) === 0;

    raiseButton.classList.toggle("disablePushable", !isZero);
    raiseButton.classList.toggle("disablePushable", isZero);
    raiseButtonFront.classList.toggle("disableFront", !isZero);
    raiseButtonFront.classList.toggle("disableFront", isZero);

    //raiseButton.disabled = isZero;
});

window.addEventListener("load", () => {
    inputRange.value = 0;
    inputRange.dispatchEvent(new Event("input"));
});