const winter = document.createElement('div');
winter.className = 'winter';
winter.setAttribute('aria-hidden', 'true');
const lights = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
const snow = document.createElement('div');
snow.className = 'snowfall';
winter.append(lights, snow);
document.body.append(winter);

const colors = ['#ff5164', '#ffc336', '#25c99a', '#58a6ff', '#bd82ff', '#ff903e'];
function drawLights() {
  const width = document.documentElement.clientWidth;
  const spans = Math.max(2, Math.round(width / 245));
  const step = width / spans;
  let markup = '';
  for (let i = 0; i < spans; i++) {
    const x = i * step;
    const sag = i % 2 ? 6 : 8;
    markup += `<path d="M${x} 0 q${step/2} ${2*sag} ${step} 0" fill="none" stroke="#455451" stroke-width="1.25"/>`;
    for (let j = 0; j < 7; j++) {
      const t = (j + 0.5) / 7;
      const k = i * 7 + j;
      const color = colors[k % colors.length];
      markup += `<g transform="translate(${x + step*t} ${4*sag*t*(1-t)}) rotate(${(t-.5)*32}) scale(.65)">
        <rect x="-2.5" y="-1" width="5" height="5" rx="1" fill="#455451"/>
        <ellipse class="bulb" cy="8" rx="3.7" ry="5.6" fill="${color}" style="color:${color};animation-delay:-${k%5 * .7}s"/>
        <ellipse cx="-1" cy="7" rx="1" ry="2" fill="white" opacity=".72"/>
      </g>`;
    }
  }
  lights.innerHTML = markup;
}
drawLights();
window.addEventListener('resize', drawLights);

for (let i = 0; i < 68; i++) {
  const flake = document.createElement('i');
  const size = 2 + Math.random() * 3;
  const seconds = 14 + Math.random() * 16;
  flake.style.cssText = `left:${Math.random()*100}%;width:${size}px;height:${size}px;
    opacity:${.38 + Math.random()*.48};animation-duration:${seconds}s;
    animation-delay:-${Math.random()*seconds}s;--drift:${Math.random()*90-45}px`;
  snow.append(flake);
}
