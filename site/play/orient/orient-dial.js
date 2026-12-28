// Shared by practice and recorded trials. No destination coordinates enter this renderer.
(() => {
  'use strict';
  const orient = window.GeoPlay.orient;
  const maxKm = orient.geometry.MAX_GREAT_CIRCLE_DISTANCE_KM;
  const radians = Math.PI / 180;
  const cardinal = ['N','NE','E','SE','S','SW','W','NW'];
  const format = angle => String(Math.round(angle) % 360).padStart(3, '0') + '°';
  function point(angle, radius) {
    return [400 + Math.sin(angle * radians) * radius, 400 - Math.cos(angle * radians) * radius];
  }
  function draw(svg, { radius, path, land, conditions }) {
    const d3 = window.d3;
    const defs = svg.append('defs');
    defs.html(`
      <radialGradient id="or-sea" cx="45%" cy="39%" r="62%">
        <stop stop-color="#113547"/><stop offset=".63" stop-color="#081e30"/>
        <stop offset=".92" stop-color="#06111e"/><stop offset="1" stop-color="#0b2637"/>
      </radialGradient>
      <linearGradient id="or-land" x2=".65" y2="1">
        <stop stop-color="#54899b"/><stop offset=".57" stop-color="#295268"/><stop offset="1" stop-color="#183346"/>
      </linearGradient>
      <pattern id="or-ink" width="5" height="5" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r=".85" fill="#cef8ff" opacity=".28"/>
      </pattern>
      <clipPath id="or-boundary"><circle cx="400" cy="400" r="${radius}"/></clipPath>`);
    const disc = svg.append('g').attr('class','or-chart');
    disc.append('circle').attr('class','orient-extent').attr('cx',400).attr('cy',400).attr('r',radius);
    const surface = disc.append('g').attr('clip-path','url(#or-boundary)');
    if (conditions.coast) {
      defs.append('path').attr('id','or-coast').attr('d',path(land));
      for (const size of [32, 18, 8]) {
        surface.append('use').attr('href','#or-coast').attr('fill','none')
          .attr('stroke','#63dff9').attr('stroke-width',size).attr('opacity',.055).attr('stroke-linejoin','round');
      }
      surface.append('use').attr('href','#or-coast').attr('class','orient-land');
      surface.append('use').attr('href','#or-coast').attr('fill','url(#or-ink)');
    }
    if (conditions.graticule) surface.append('path').attr('class','orient-graticule').attr('d',path(d3.geoGraticule10()));
    if (conditions.rings) {
      for (const km of [5000, 10000, 15000]) {
        const r = radius * km / maxKm;
        surface.append('circle').attr('class','orient-ring').attr('cx',400).attr('cy',400).attr('r',r);
        const [x,y] = point(310,r);
        surface.append('text').attr('class','orient-ring-label').attr('x',x).attr('y',y+5)
          .attr('text-anchor','middle').text(km / 1000 + 'k');
      }
    }
    const bezel = disc.append('g').attr('aria-hidden','true');
    for (const a of d3.range(0,360,45)) {
      const [x,y] = point(a,radius);
      bezel.append('line').attr('class','orient-axis').attr('x1',400).attr('y1',400).attr('x2',x).attr('y2',y);
    }
    for (const step of [1,5,15]) {
      const ticks = d3.range(0,360,step).filter(a=>step===15 || a % (step===1?5:15));
      bezel.append('path').attr('class','or-tick or-step-'+step)
        .attr('d',ticks.map(a=>'M'+point(a,radius+5)+'L'+point(a,radius+7+step)).join(''));
    }
    for (const a of d3.range(0,360,15)) {
      const [x,y] = point(a,radius+39);
      bezel.append('text').attr('x',x).attr('y',y+5).attr('text-anchor','middle')
        .attr('class',a%45?'or-degree':a?'or-cardinal':'orient-north')
        .text(a%45 ? a : cardinal[a/45]);
    }
    bezel.append('path').attr('d','M400 32l-7 17 7-3 7 3Z').attr('fill','#ffb068');
    const needle = svg.append('g').attr('class','or-needle').attr('visibility','hidden');
    needle.append('line').attr('x1',400).attr('x2',400).attr('y1',400).attr('y2',400-radius);
    needle.append('path').attr('d','M400 57l-7 -13h14Z');
    svg.append('circle').attr('class','or-origin').attr('cx',400).attr('cy',400).attr('r',14);
    return needle;
  }

  function instrument(shell, needle, title) {
    const panel = document.createElement('div');
    panel.className = 'or-live';
    panel.innerHTML = `<h3>${title}</h3><div class="or-values">
      <div><span>Bearing</span><strong>—</strong></div>
      <div><span>Distance · km</span><strong>—</strong></div></div>
      <div class="or-range"><i></i></div>`;
    shell.conditions.prepend(panel);
    const [direction,distance] = panel.querySelectorAll('strong');
    const bar = panel.querySelector('i');
    return (angle,km) => {
      const valid = Number.isFinite(km);
      direction.textContent = valid ? format(angle) : '—';
      distance.textContent = valid ? Math.round(km).toLocaleString('en-US') : '—';
      bar.style.transform = 'scaleX('+ (valid ? km/maxKm : 0) +')';
      needle.attr('visibility', valid ? 'visible':'hidden').attr('transform',`rotate(${angle || 0} 400 400)`);
    };
  }

  function progress(head, index, total, label) {
    head.innerHTML = '<strong>'+label+'</strong><div class="or-steps"></div><span></span>';
    const track = head.querySelector('.or-steps');
    for (let i=1; i<=total; i++) {
      const item = document.createElement('i');
      item.className = i < index ? 'done' : i === index ? 'active' : '';
      track.append(item);
    }
    head.lastChild.textContent = String(index).padStart(2,'0')+' / 0'+total;
  }

  // One visible target at a time. Only a released pointer or a keypress can
  // capture it. Dragging past the target must not silently advance practice.
  function practice(shell, svg, head, radius) {
    const stages = [[60,7000],[225,11500],[345,4500]];
    const beacon = svg.append('g').attr('class','or-beacon').attr('pointer-events','none');
    beacon.html('<circle r="22"/><circle r="12"/><circle r="3"/>');
    const guide = shell.task.querySelector('.or-guide');
    const heading = shell.task.querySelector('.or-goal');
    const status = shell.task.querySelector('.or-coach');
    let index = 0;
    const show = () => {
      const [angle, km] = stages[index];
      progress(head,index+1,stages.length,'Practice · Beacons');
      heading.textContent = format(angle)+'  /  '+km.toLocaleString('en-US')+' km';
      beacon.attr('transform','translate('+point(angle,km/maxKm*radius)+')');
    };
    show();
    return (bearing, km, release) => {
      if (index===stages.length) return;
      const [angle,range] = stages[index];
      const turn = orient.geometry.signedAngle(angle-bearing);
      const reach = range-km;
      const offset = Math.hypot(...point(angle,range/maxKm*radius).map((x,i)=>x-point(bearing,km/maxKm*radius)[i]));
      const near = offset <= 22;
      beacon.classed('in-range',near);
      if (release && near) {
        index++;
        if (index===stages.length) {
          beacon.remove();
          heading.textContent = '3 / 3 captured';
          guide.textContent = 'Calibration complete. Start the field to locate real cities.';
          status.textContent = 'Ready to navigate';
          return;
        }
        show();
        beacon.classed('in-range',false);
        status.textContent = 'Captured · Find the next beacon';
        return;
      }
      const turnHint = turn>0 ? 'Rotate clockwise' : 'Rotate counterclockwise';
      status.textContent = near ? 'Release to capture' : Math.abs(turn)>8 ? turnHint : reach>0 ? 'Extend your line' : 'Shorten your line';
    };
  }
  orient.dial = { draw, instrument, progress, practice, format };
})();
