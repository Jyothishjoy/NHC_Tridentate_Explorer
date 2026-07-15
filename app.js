const PAGE_SIZE = 50;
let allRows = [], filteredRows = [], page = 1, selectedRefcode = null, RDKit = null, rdkitError = false;
let sortField = 'refcode', sortDirection = 'asc';

const $ = (id) => document.getElementById(id);
const tablePanel = document.querySelector('.table-panel');
const detailPanel = document.querySelector('.detail-panel');
const displayNames = {
  refcode: 'Refcode', refcodes: 'Related refcodes', metal_center: 'Metal center', ligand_name: 'Ligand name',
  ligand_formula: 'Ligand formula', nhc_subtypes: 'NHC subtype', carbene_count: 'Carbene count',
  coordinating_atom_set: 'Coordinating atom set', ligand_charge: 'Ligand charge', mononuclear: 'Mononuclear'
};

function parseCSV(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (c === '"' && quoted && n === '"') { field += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) { row.push(field); field = ''; }
    else if ((c === '\n' || c === '\r') && !quoted) { if (c === '\r' && n === '\n') i++; row.push(field); if (row.some(x => x !== '')) rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const headers = rows.shift();
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] || ''])));
}

function populateFilter(id, values) {
  const select = $(id); [...values].sort().forEach(value => select.add(new Option(value, value)));
}

function syncPanelHeight() {
  if (window.innerWidth <= 960) { tablePanel.style.height = ''; return; }
  tablePanel.style.height = `${Math.ceil(detailPanel.getBoundingClientRect().height)}px`;
}

function applyFilters() {
  const query = $('search').value.trim().toLowerCase(), metal = $('metal-filter').value, subtype = $('subtype-filter').value;
  filteredRows = allRows.filter(row => (!metal || row.metal_center === metal) && (!subtype || row.nhc_subtypes === subtype) && (!query || Object.values(row).some(value => value.toLowerCase().includes(query))));
  page = 1; sortRows(); renderTable();
}

function sortRows() {
  const direction = sortDirection === 'asc' ? 1 : -1;
  filteredRows.sort((a, b) => {
    const aValue = a[sortField] || '', bValue = b[sortField] || '';
    if (sortField === 'carbene_count') return direction * ((Number(aValue) || 0) - (Number(bValue) || 0));
    return direction * aValue.localeCompare(bValue, undefined, { numeric: true, sensitivity: 'base' });
  });
}

function updateSortHeaders() {
  document.querySelectorAll('.sort-button').forEach(button => {
    const active = button.dataset.sort === sortField, th = button.closest('th'), icon = button.querySelector('span');
    th.setAttribute('aria-sort', active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none');
    icon.textContent = active ? (sortDirection === 'asc' ? '↑' : '↓') : '';
  });
}

function renderTable() {
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE)); page = Math.min(page, totalPages);
  const visible = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  $('results').innerHTML = visible.map(row => `<tr class="${row.refcode === selectedRefcode ? 'selected' : ''}" data-refcode="${escapeHTML(row.refcode)}">
    <td><button class="refcode" type="button">${escapeHTML(row.refcode)}</button></td><td>${escapeHTML(row.metal_center)}</td><td>${escapeHTML(row.nhc_subtypes)}</td><td>${escapeHTML(row.coordinating_atom_set)}</td><td>${escapeHTML(row.carbene_count)}</td><td>${escapeHTML(row.ligand_formula)}</td></tr>`).join('') || '<tr><td colspan="6">No records match these filters.</td></tr>';
  $('result-count').textContent = `${filteredRows.length.toLocaleString()} of ${allRows.length.toLocaleString()} records`;
  $('page-label').textContent = `Page ${page} of ${totalPages}`; $('previous').disabled = page === 1; $('next').disabled = page === totalPages;
  updateSortHeaders();
  document.querySelectorAll('#results tr[data-refcode]').forEach(tr => tr.addEventListener('click', () => selectRecord(tr.dataset.refcode)));
}

function selectRecord(refcode) {
  selectedRefcode = refcode; const row = allRows.find(r => r.refcode === refcode); if (!row) return;
  $('empty-detail').hidden = true; $('detail').hidden = false; $('detail-refcode').textContent = refcode;
  $('csd-link').href = `https://www.ccdc.cam.ac.uk/structures/Search?Ccdcid=${encodeURIComponent(refcode)}&DatabaseToSearch=Published`;
  $('detail-smiles').textContent = row.ligand_smiles || 'No ligand SMILES was supplied for this record.';
  $('detail-fields').innerHTML = Object.entries(displayNames).map(([key, label]) => `<dt>${label}</dt><dd>${escapeHTML(row[key] || '-')}</dd>`).join('');
  drawSmiles(row.ligand_smiles); renderTable(); requestAnimationFrame(syncPanelHeight);
}

function drawSmiles(smiles) {
  const target = $('structure-render'), status = $('structure-status'); target.innerHTML = '';
  if (!smiles) { target.hidden = true; status.hidden = false; status.textContent = 'No SMILES string is available for this record.'; return; }
  if (!RDKit) { target.hidden = true; status.hidden = false; status.textContent = rdkitError ? 'The chemistry renderer could not be loaded. Check your internet connection and refresh.' : 'Preparing the 2D ligand structure…'; return; }
  try {
    let molecule;
    try { molecule = RDKit.get_mol(smiles); } catch (_) { molecule = null; }
    // Some CSD-exported carbene SMILES fail strict valence sanitization but still have drawable connectivity.
    if (!molecule) molecule = RDKit.get_mol(smiles, JSON.stringify({ sanitize: false, removeHs: false }));
    if (!molecule) throw new Error('Invalid SMILES');
    target.innerHTML = molecule.get_svg_with_highlights(JSON.stringify({ width: 620, height: 420, legend: '' }));
    molecule.delete(); target.hidden = false; status.hidden = true;
  } catch (_) { target.hidden = true; status.hidden = false; status.textContent = 'This ligand SMILES could not be converted to a 2D drawing.'; }
}

function escapeHTML(value) { return String(value).replace(/[&<>'"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[c])); }

fetch('nhc_tridentate_csd_hits.csv').then(response => { if (!response.ok) throw new Error(); return response.text(); }).then(text => {
  allRows = parseCSV(text); filteredRows = [...allRows]; sortRows(); populateFilter('metal-filter', new Set(allRows.map(r => r.metal_center))); populateFilter('subtype-filter', new Set(allRows.map(r => r.nhc_subtypes))); renderTable(); syncPanelHeight();
}).catch(() => { $('results').innerHTML = '<tr><td colspan="6">The CSV could not be loaded. Open this folder through a local web server (see README).</td></tr>'; });

if (window.initRDKitModule) {
  initRDKitModule({ locateFile: file => `https://unpkg.com/@rdkit/rdkit/dist/${file}` }).then(module => {
    RDKit = module; RDKit.set_prefer_coordgen(true);
    if (selectedRefcode) drawSmiles(allRows.find(row => row.refcode === selectedRefcode).ligand_smiles);
  }).catch(() => { rdkitError = true; if (selectedRefcode) drawSmiles(allRows.find(row => row.refcode === selectedRefcode).ligand_smiles); });
} else { rdkitError = true; }

['search', 'metal-filter', 'subtype-filter'].forEach(id => $(id).addEventListener(id === 'search' ? 'input' : 'change', applyFilters));
document.querySelectorAll('.sort-button').forEach(button => button.addEventListener('click', () => { const field = button.dataset.sort; sortDirection = field === sortField ? (sortDirection === 'asc' ? 'desc' : 'asc') : 'asc'; sortField = field; page = 1; sortRows(); renderTable(); }));
$('clear-filters').addEventListener('click', () => { $('search').value = ''; $('metal-filter').value = ''; $('subtype-filter').value = ''; applyFilters(); });
$('previous').addEventListener('click', () => { page--; renderTable(); }); $('next').addEventListener('click', () => { page++; renderTable(); });
new ResizeObserver(syncPanelHeight).observe(detailPanel);
window.addEventListener('resize', syncPanelHeight);
