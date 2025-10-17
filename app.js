'use strict';

const grid = document.getElementById('grid');
const empty = document.getElementById('empty');
const q = document.getElementById('q');
const csvfile = document.getElementById('csvfile');
const sortBy = document.getElementById('sortBy');
const sortDirBtn = document.getElementById('sortDir');
const tip = document.getElementById('tip');

let rows = [];
let sortAsc = true;

function getMyRating(title){
  return Number(localStorage.getItem('jackime_rating_'+title)) || 0;
}
function setMyRating(title,val){
  localStorage.setItem('jackime_rating_'+title, String(val));
}

function headerIndex(headers, name){
  return headers.findIndex(h => h && h.toString().trim().toLowerCase() === name);
}

function normalizeRow(arr, map){
  const get = key => {
    const i = map[key];
    return i >= 0 ? (arr[i] ?? '').toString().trim() : '';
  };
  return {
    name: get('name'),
    episodes: Number(get('episodes')) || 0,
    apiRating: Number(get('rating')) || 0,
    desc: get('description'),
    image: get('image'),
    link: get('link')
  };
}

function buildFromParsed(data){
  if(!data || !data.length){ alert('Empty CSV'); return; }
  const headers = data[0].map(v => (v||'').toString().trim().toLowerCase());
  const map = {
    name: headerIndex(headers,'name'),
    episodes: headerIndex(headers,'episodes'),
    rating: headerIndex(headers,'rating'),
    description: headerIndex(headers,'description'),
    image: headerIndex(headers,'image'),
    link: headerIndex(headers,'link')
  };
  const missing = Object.entries(map).filter(([k,v])=>v<0);
  if(missing.length){
    alert('Missing required header(s): '+ missing.map(([k])=>k).join(', '));
    return;
  }
  rows = data.slice(1).map(r => normalizeRow(r, map)).filter(r=>r.name);
  tip.style.display = 'none';
  render();
}

function render(list = rows){
  const key = sortBy.value;
  const sorted = [...list].sort((a,b)=>{
    const va = key==='name' ? a.name.toLowerCase() :
      (key==='episodes'?a.episodes :
      key==='apiRating'?a.apiRating :
      getMyRating(a.name));
    const vb = key==='name' ? b.name.toLowerCase() :
      (key==='episodes'?b.episodes :
      key==='apiRating'?b.apiRating :
      getMyRating(b.name));
    if(va < vb) return sortAsc ? -1 : 1;
    if(va > vb) return sortAsc ? 1 : -1;
    return 0;
  });

  grid.innerHTML = '';
  if(!sorted.length){ empty.style.display='block'; return; }
  empty.style.display='none';

  sorted.forEach(r=>{
    const card = document.createElement('div');
    card.className = 'card';

    const t = document.createElement('div');
    t.className = 'thumb';
    const img = document.createElement('img');
    img.loading='lazy'; img.alt = r.name; img.src = r.image || '';
    t.appendChild(img);

    const pill = document.createElement('span');
    pill.className='pill';
    pill.textContent = (r.episodes||'-') + ' eps';
    t.appendChild(pill);

    const c = document.createElement('div');
    c.className='content';
    const title = document.createElement('div');
    title.className='title'; title.textContent = r.name;
    const meta = document.createElement('div');
    meta.className='meta'; meta.textContent = 'API rating: ' + (r.apiRating || '—');
    const desc = document.createElement('div');
    desc.className='desc'; desc.textContent = r.desc || '';

    const actions = document.createElement('div');
    actions.className='actions';
    const link = document.createElement('a');
    link.className='link'; link.href = r.link || '#'; link.target='_blank'; link.textContent='MAL';

    const rate = document.createElement('div');
    rate.className='rate';
    const label = document.createElement('span');
    label.className='muted'; label.textContent='My rating';
    const input = document.createElement('input');
    input.className='num'; input.type='number';
    input.min='0'; input.max='10'; input.step='0.1';
    input.value = getMyRating(r.name) || '';
    input.addEventListener('change', e=>{
      setMyRating(r.name, Number(e.target.value)||0);
      render(filterRows(q.value));
    });

    rate.appendChild(label); rate.appendChild(input);
    actions.appendChild(link); actions.appendChild(rate);

    c.appendChild(title); c.appendChild(meta); c.appendChild(desc); c.appendChild(actions);
    card.appendChild(t); card.appendChild(c);
    card.addEventListener('click', ()=>openDetail(r));
    grid.appendChild(card);
  });
}

function filterRows(term){
  term = (term||'').toString().toLowerCase().trim();
  if(!term) return rows;
  return rows.filter(r => (r.name + ' ' + r.desc).toLowerCase().includes(term));
}

function openDetail(r){
  const dlg = document.getElementById('detail');
  document.getElementById('dimg').src = r.image || '';
  document.getElementById('dtitle').textContent = r.name;
  document.getElementById('deps').textContent = 'Eps: ' + (r.episodes || '—');
  document.getElementById('dscore').textContent = 'API Rating: ' + (r.apiRating || '—');
  document.getElementById('dlink').href = r.link || '#';
  document.getElementById('ddesc').textContent = r.desc || '';
  const dinput = document.getElementById('dinput');
  dinput.value = getMyRating(r.name) || '';
  dinput.onchange = () => { setMyRating(r.name, Number(dinput.value)||0); render(filterRows(q.value)); };
  dlg.showModal();
}

// Filters & sorting
q.addEventListener('input', ()=>render(filterRows(q.value)));
sortBy.addEventListener('change', ()=>render(filterRows(q.value)));
sortDirBtn.addEventListener('click', ()=>{
  sortAsc = !sortAsc;
  sortDirBtn.setAttribute('aria-pressed', String(!sortAsc));
  render(filterRows(q.value));
});

// File input
csvfile.addEventListener('change', e=>{
  if(e.target.files && e.target.files[0]) parseCSVFile(e.target.files[0]);
});
function parseCSVFile(file){
  Papa.parse(file,{
    complete:(res)=>buildFromParsed(res.data),
    error:(err)=>alert('CSV parse error: '+err),
    skipEmptyLines:'greedy'
  });
}

// Ratings export/clear
document.getElementById('exportBtn').addEventListener('click', ()=>{
  const out = {};
  rows.forEach(r=>{
    const v=getMyRating(r.name);
    if(v) out[r.name]=v;
  });
  const blob = new Blob([JSON.stringify(out,null,2)],{type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'jackime-ratings.json';
  a.click();
});

document.getElementById('clearBtn').addEventListener('click', ()=>{
  if(confirm('Clear all saved ratings in this browser?')){
    rows.forEach(r=>localStorage.removeItem('jackime_rating_'+r.name));
    render(filterRows(q.value));
  }
});

// Demo loader
document.getElementById('demoBtn').addEventListener('click', ()=>{
  const csv = `name,episodes,Rating,Description,image,link
Blue Lock,24,7.86,Yoichi Isagi joins a ruthless striker training program.,https://cdn.myanimelist.net/images/anime/1909/120739.jpg,https://myanimelist.net/anime/49596
Chainsaw Man,12,8.44,Denji merges with his pet devil Pochita.,https://cdn.myanimelist.net/images/anime/1806/126216.jpg,https://myanimelist.net/anime/44511
Death Note,37,8.62,A student discovers a deadly notebook.,https://cdn.myanimelist.net/images/anime/9/9453.jpg,https://myanimelist.net/anime/1535`;
  const parsed = Papa.parse(csv,{skipEmptyLines:true});
  buildFromParsed(parsed.data);
});

// Auto-load anime.csv if present
(async ()=>{
  try{
    const res = await fetch('anime.csv',{cache:'no-store'});
    if(res.ok){
      const text = await res.text();
      const parsed = Papa.parse(text,{skipEmptyLines:true});
      buildFromParsed(parsed.data);
    }
  }catch(e){
    console.log('No anime.csv found (that’s fine)');
  }
})();
