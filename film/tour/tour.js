// The headings and transcript also work without JavaScript.
const video = document.querySelector("video");
const status = document.getElementById("status");
for (const heading of document.querySelectorAll("h3")) {
  const time = heading.querySelector("time");
  const start = Number(time.dataset.seconds);
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", `Play from ${heading.textContent.trim()}`);
  button.append(...heading.childNodes);
  heading.append(button);
  button.addEventListener("click", async () => {
    status.textContent = "";
    video.currentTime = start;
    video.focus();
    try {
      await video.play();
    } catch {
      status.textContent =
        "Use the player controls to start the film, or download the MP4 below.";
    }
  });
}
