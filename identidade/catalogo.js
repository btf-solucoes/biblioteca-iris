function parseCSV(s){let rows=[],row=[],v='',q=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++}else q=!q}else if(!q&&c===','){row.push(v);v=''}else if(!q&&c==='\n'){row.push(v.replace(/\r$/,''));rows.push(row);row=[];v=''}else v+=c}if(v||row.length){row.push(v);rows.push(row)}let h=rows.shift()||[];return rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]||''])))}
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

const tipos={artigos:"Artigos científicos",livros:"Livros",aulas:"Aulas",blogs:"Blogs","divulgacao-cientifica":"Divulgação científica","pacotes-r":"Pacotes R",documentacao:"Documentação",tutoriais:"Tutoriais",guias:"Guias metodológicos",repositorios:"Repositórios"};
const temas={"metodo-cientifico":"Método científico","planejamento-amostral":"Planejamento amostral","gestao-dados":"Gestão de dados","fundamentos-estatistica":"Fundamentos de estatística","analise-exploratoria":"Análise exploratória","testes-estatisticos":"Testes estatísticos","modelos-estatisticos":"Modelos estatísticos",diagnosticos:"Diagnósticos estatísticos",multivariadas:"Análises multivariadas",visualizacao:"Visualização de dados","escrita-cientifica":"Escrita científica","programacao-r":"Programação em R","ciencia-aberta":"Ciência aberta"};
const paginasAgrupadas={
  'metodo-cientifico':'metodologia-cientifica',
  'planejamento-amostral':'metodologia-cientifica',
  'fundamentos-estatistica':'analises-estatisticas',
  'analise-exploratoria':'analises-estatisticas',
  'testes-estatisticos':'analises-estatisticas',
  'modelos-estatisticos':'analises-estatisticas',
  'diagnosticos':'analises-estatisticas',
  'multivariadas':'analises-estatisticas',
  'programacao-r':'programacao-ciencia-aberta',
  'ciencia-aberta':'programacao-ciencia-aberta'
};
const urlTema=(tema,root)=>root+'temas/'+(paginasAgrupadas[tema]||tema)+'.html'+(paginasAgrupadas[tema]?'?tema='+encodeURIComponent(tema):'');
const node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
const subcats={'orientacoes-gerais':'Orientações gerais','titulo-resumo':'Título, palavras-chave e resumo',introducao:'Introdução',metodologia:'Metodologia',resultados:'Resultados',discussao:'Discussão',referencias:'Referências'};
const subs=r=>(r.subcategorias||'').split(';').map(s=>s.trim()).filter(Boolean);
const tags=r=>(r.temas||'').split(';').map(s=>s.trim()).filter(Boolean);
function packageAuthors(credits) {
  const entries = [...credits.matchAll(/([^[\]]+?)\s*\[([^\]]+)\](?:\s*\([^)]*\))*/g)];
  const authors = entries.filter(([, , roles]) => roles.split(/\s*,\s*/).includes('aut'))
    .map(([, name]) => name.replace(/^[\s,;]+/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return authors.length ? authors.join(', ') : credits.replace(/\s+/g, ' ').trim();
}

function packageLinks(record) {
  const candidate = label => label + ' (candidato)';
  const labels = {site: 'Site do pacote', repositorio: 'Repositório', cran: 'CRAN', documentacao: 'Documentação oficial do R'};
  const main = labels[record.fonte_tipo] || 'Fonte original';
  const list = (label, value) => (value || '').split(' | ').filter(Boolean)
    .map((url, index, urls) => [urls.length > 1 ? label + ' ' + (index + 1) : label, url]);
  return [
    [record.fonte_candidata ? candidate(main) : main, record.url],
    ['CRAN', record.cran],
    [record.github_candidato ? candidate('GitHub') : 'GitHub', record.github],
    ['Documentação HTML', record.manual_html],
    ['Manual PDF', record.manual_pdf],
    [candidate('Índice da documentação'), record.documentacao_candidata],
    ['Tutorial', record.tutorial_validado],
    ...list(candidate('Tutorial'), record.tutoriais_candidatos),
    ...list(candidate('Exemplo de aplicação'), record.exemplos_candidatos)
  ];
}

const idiomasCatalogo = {pt: 'Português', en: 'Inglês', es: 'Espanhol'};
const formatosLivros = {html: 'Leitura online', pdf: 'PDF'};
const livroIntegral = r => r.tipo === 'livros' && r.livro_acesso === 'integral-confirmado';
const coresNivel = {Iniciante: 'iniciante', Intermediário: 'intermediario', Avançado: 'avancado'};
function niveisConhecimento(record) {
  const value = record.tipo === 'livros' ? record.livro_nivel : record.recurso_nivel;
  return [...new Set((value || '').split(';').map(level => level.trim()))]
    .filter(level => Object.hasOwn(coresNivel, level));
}

function formatosLivro(record) {
  if (!livroIntegral(record)) return [];
  return Object.keys(formatosLivros).filter(format => record['livro_' + format]);
}

function linksLivro(record) {
  if (!livroIntegral(record)) return [];
  return [['Ler livro online', record.livro_html], ['Acessar PDF', record.livro_pdf]];
}

const isVideo = r => Boolean(r.video_id);
const videoNames = r => (r.video_pacotes || '').split(';').filter(Boolean);
const videoPackageIds = r => (r.video_pacote_ids || '').split(';').filter(Boolean);
const articleFormats = r => [r.artigo_html && 'html', r.artigo_pdf && 'pdf'].filter(Boolean);

let carregamentoAcesso;
function carregarAcesso(source) {
  if (!carregamentoAcesso) {
    carregamentoAcesso = new Promise(resolve => {
      const script = document.createElement('script');
      script.src = new URL('acesso-bibliografico.js', new URL(source, document.baseURI)).href;
      script.onload = () => resolve(window.IRIS_ACESSO || {});
      script.onerror = () => resolve({});
      document.head.append(script);
    });
  }
  return carregamentoAcesso;
}

const mensagensAcesso = {
  aberto: 'Acesso aberto.',
  gratuito: 'Texto integral gratuito. Licença aberta não confirmada.',
  institucional: 'Acesso institucional identificado. A disponibilidade depende da instituição, da assinatura e do período de cobertura.',
  restrito: 'O texto integral desta obra não está disponível gratuitamente na fonte indicada. O acesso poderá ser disponibilizado por meio de assinaturas institucionais, bibliotecas universitárias ou pelo Portal de Periódicos CAPES, conforme a instituição e a cobertura contratada.',
  'nao-confirmado': 'A disponibilidade do texto integral ainda não foi confirmada.'
};

function linksAcesso(record, acesso) {
  return [
    ['Publicação original', acesso.original],
    ['DOI', record.doi && 'https://doi.org/' + record.doi],
    ['Texto integral', acesso.texto_integral],
    ['Repositório institucional', acesso.repositorio],
    ['Consultar acesso institucional', acesso.consulta_institucional],
    ['Consultar Portal de Periódicos CAPES', acesso.consulta_capes]
  ];
}

function videoUrl(record, kind) {
  if (!/^[\w-]{11}$/.test(record.video_id || '')) return '';
  const id = record.video_id;
  const expected = {
    video_embed: 'https://www.youtube-nocookie.com/embed/' + id,
    video_miniatura: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'
  }[kind];
  return record[kind] === expected ? expected : '';
}

function videoContent(record, root, packageIndex) {
  const fragment = node('div', 'video-content');
  const id = record.video_id;
  const direct = /^[A-Za-z0-9_-]{11}$/.test(id) ? 'https://www.youtube.com/watch?v=' + id : '';
  const embed = videoUrl(record, 'video_embed');
  const canEmbed = embed && ['http:', 'https:'].includes(location.protocol);
  const control = node(canEmbed ? 'button' : 'a', 'video-play');
  if (canEmbed) {
    control.type = 'button';
    control.addEventListener('click', () => {
      const frame = node('iframe', 'video-frame');
      frame.title = record.titulo;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      const url = new URL(embed);
      url.searchParams.set('autoplay', '1');
      url.searchParams.set('origin', location.origin);
      frame.src = url.href;
      control.replaceWith(frame);
      frame.focus();
    }, {once:true});
  } else if (direct) {
    control.href = direct;
    control.target = '_blank';
    control.rel = 'noopener';
  }
  if (canEmbed || direct) {
    const label = canEmbed ? 'Reproduzir' : 'Assistir no YouTube';
    control.setAttribute('aria-label', label + ' — ' + record.titulo);
    const thumbnail = videoUrl(record, 'video_miniatura');
    if (thumbnail) {
      const image = node('img', 'video-thumbnail');
      image.src = thumbnail;
      image.alt = '';
      image.loading = 'lazy';
      image.width = 480;
      image.height = 360;
      control.append(image);
    }
    control.append(node('span', 'video-play-label', label));
    fragment.append(control);
  }
  const refs = node('div', 'reference-links');
  for (const id of videoPackageIds(record)) {
    const pkg = packageIndex.get(id);
    if (!pkg) continue;
    const a = node('a', '', 'Ficha de ' + pkg.titulo);
    a.href = root + 'materiais/pacotes-r.html?pacote=' + encodeURIComponent(id);
    refs.append(a);
  }
  for (const doc of JSON.parse(record.video_docs || '[]')) {
    try {
      const url = new URL(doc.url);
      if (url.protocol !== 'https:' || url.username || url.password) continue;
      const a = node('a', '', 'Documentação de ' + doc.nome + ' ↗');
      a.href = url.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      refs.append(a);
    } catch {}
  }
  if (refs.children.length) fragment.append(refs);
  return fragment;
}

function guideLinks(record) {
  const pdf = record.texto_integral;
  const match = /^https:\/\/raw\.githubusercontent\.com\/rstudio\/cheatsheets\/([0-9a-f]{40})\/(.+\.pdf)$/.exec(pdf || '');
  if (!match || record.url !== pdf) return [['Fonte original',record.url],['Texto integral',pdf]];
  const source = 'https://github.com/rstudio/cheatsheets/blob/' + match[1] + '/' + match[2];
  return [['Acessar PDF',pdf],['Repositório Posit', source === record.fonte_candidata ? source : '']];
}

function searchText(record) {
  if (isVideo(record) || record.recurso_idioma || record.artigo_status) return norm([
    record.titulo, record.autores, record.descricao, record.video_id, record.video_pacotes,
    record.artigo_revista, record.doi ? "https://doi.org/" + record.doi : "", record.palavras_chave_pt, record.palavras_chave_en,
    ...tags(record).map(t=>temas[t])
  ].join(' '));
  if (livroIntegral(record)) return norm([
    record.titulo, record.autores, record.descricao, record.palavras_chave_pt, record.palavras_chave_en,
    record.livro_ferramentas, ...tags(record).map(t => temas[t])
  ].join(' '));
  if (record.tipo !== 'pacotes-r') return norm(Object.values(record).join(' '));
  return norm([record.titulo, record.autores, record.descricao, record.temas, record.ecossistema,
    record.palavras_chave_pt, record.palavras_chave_en, ...tags(record).map(t => temas[t])].join(' '));
}


function searchRank(record, query) {
  const title = norm(record.titulo).trim();
  if (title === query) return record.tipo === 'pacotes-r' ? 0 : 1;
  if (title.startsWith(query)) return 2;
  if (title.includes(query)) return 3;
  const keywords = norm([record.palavras_chave_pt, record.palavras_chave_en, record.temas, ...tags(record).map(t=>temas[t])].join(' '));
  if (keywords.includes(query)) return 4;
  return 5;
}

function quantidadeCatalogo(n,tipo,videosOnly=false) {
  const nomes={artigos:['artigo científico','artigos científicos'],livros:['livro','livros'],
    aulas:['aula ou videoaula','aulas e videoaulas'],blogs:['blog','blogs'],'divulgacao-cientifica':['texto de divulgação científica','textos de divulgação científica'],
    'pacotes-r':['pacote R','pacotes R'],documentacao:['documentação','documentações'],
    tutoriais:['tutorial','tutoriais'],guias:['guia','guias'],repositorios:['repositório','repositórios']};
  const [singular,plural]=videosOnly?['videoaula','videoaulas']:(nomes[tipo]||['material','materiais']);
  return n+' '+(n===1?singular:plural)+' '+(n===1?'disponível':'disponíveis');
}
const resumoFiltrado=(exibidos,total)=>'Exibindo '+exibidos+' de '+total+' '+(total===1?'material':'materiais');
const totalUnicoCSV=csv=>new Set(parseCSV(csv.replace(/^\uFEFF/,'')).map(r=>r.id).filter(Boolean)).size;
async function carregarCSVIris(source) {
  if (location.protocol==='file:') {
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=source.replace(/\.csv$/,'-local.js');
      script.onload=()=>typeof window.IRIS_CSV==='string'?resolve(window.IRIS_CSV):reject(Error('Dados locais ausentes'));
      script.onerror=()=>reject(Error('Falha ao carregar catálogo local'));
      document.head.append(script);
    });
  }
  const response=await fetch(source);
  if(!response.ok)throw Error('Falha ao carregar catálogo');
  return response.text();
}

document.querySelectorAll('[data-catalog]').forEach(async el=>{
const nav=node('nav','catalog-nav');const home=node('a','','Início');home.href=el.dataset.source.startsWith('../')?'../index.html':'index.html';nav.append(home);if(el.dataset.tema||el.dataset.temas||el.dataset.tipo){const back=node('a','','Biblioteca');back.href='../biblioteca.html';nav.append(back)}el.append(nav);
const packages=el.dataset.tipo==='pacotes-r';const books=el.dataset.tipo==='livros';const articles=el.dataset.tipo==='artigos';const videosOnly=el.hasAttribute('data-video-only');const rootPath=el.dataset.source.startsWith('../')?'../':'';if(!packages){const all=node('a','','Ver todos os pacotes R');all.href=rootPath+'materiais/pacotes-r.html';nav.append(all)}
const sectionCount=node('p','catalog-section-total');sectionCount.setAttribute('aria-live','polite');
const panel=node('div','catalog-panel');const input=node('input','form-control');input.type='search';input.placeholder=packages?'Pesquisar pelo nome ou finalidade do pacote...':'Pesquisar títulos, autores, métodos ou pacotes R...';input.setAttribute('aria-label','Pesquisar referências');input.value=new URLSearchParams(location.search).get('q')||'';panel.append(input);
const filters=node('div','catalog-filters');panel.append(filters);el.append(sectionCount,panel);
const out=node('div','catalog-results');const count=node('p','catalog-count');count.setAttribute('aria-live','polite');el.append(count,out);
function select(label,options){const wrap=node('label','catalog-filter',label);const s=node('select','form-select');for(const [v,t] of options){const o=node('option','',t);o.value=v;s.append(o)}wrap.append(s);filters.append(wrap);return s}
try{const [csv, acessos]=await Promise.all([carregarCSVIris(el.dataset.source),carregarAcesso(el.dataset.source)]);const rows=parseCSV(csv.replace(/^\uFEFF/,'')).filter(r => r.tipo !== 'livros' || livroIntegral(r) || acessos[r.id] || r.livro_acesso in mensagensAcesso);const searchable = new Map(rows.map(r => [r, searchText(r)]));
const packageIndex = new Map(rows.filter(r=>r.tipo==='pacotes-r').map(r=>[r.id,r]));
const videoIndex = new Map();
for (const video of rows.filter(isVideo)) {
  for (const id of videoPackageIds(video)) {
    if (!videoIndex.has(id)) videoIndex.set(id,[]);
    videoIndex.get(id).push(video);
  }
}
const requestedPackage = packages ? new URLSearchParams(location.search).get('pacote') : '';
let selectedPackage = packageIndex.has(requestedPackage) ? requestedPackage : '';
const selectedReference = new URLSearchParams(location.search).get('ref');
let selectedVideo = videosOnly ? new URLSearchParams(location.search).get('video') : '';
const groupedThemes = (el.dataset.temas || '').split(';').filter(t=>Object.hasOwn(temas,t));
const types = (el.dataset.tipos || '').split(';').filter(Boolean);
const base=rows.filter(r=>(!selectedReference||r.id===selectedReference)&&(!el.dataset.tema||tags(r).includes(el.dataset.tema))&&(!groupedThemes.length||tags(r).some(t=>groupedThemes.includes(t)))&&
  (!el.dataset.tipo||r.tipo===el.dataset.tipo)&&(!types.length||types.includes(r.tipo))&&
  (!videosOnly||isVideo(r)));
sectionCount.textContent=quantidadeCatalogo(base.length,el.dataset.tipo,videosOnly);
if(selectedReference){panel.hidden=true;const back=node('a','','Ver catálogo completo');back.href=rootPath+'biblioteca.html';nav.append(back);input.value='';}
const type=select('Tipo de material',[['','Todos'],...Object.entries(tipos).filter(([id])=>!types.length||types.includes(id))]);if(el.dataset.tipo){type.value=el.dataset.tipo;type.disabled=true}
const area=select('Área do conhecimento',[['','Todas'],...Object.entries(temas).filter(([id])=>!groupedThemes.length||groupedThemes.includes(id))]);if(el.dataset.tema){area.value=el.dataset.tema;area.disabled=true}else if(groupedThemes.length){const topic=new URLSearchParams(location.search).get('tema');if(groupedThemes.includes(topic))area.value=topic}
const year=select('Ano',[['','Todos'],...[...new Set(base.map(r=>r.ano).filter(Boolean))].sort().reverse().map(y=>[y,y])]);
const articleField = key => [...new Set(base.map(r=>r[key]).filter(Boolean))].sort();
const guideLanguage = types.includes('guias') ? select('Idioma',[['','Todos'],
  ...articleField('recurso_idioma').map(code=>[code,idiomasCatalogo[code]||code])]) : null;
const articleLanguage = articles ? select('Idioma',[['','Todos'],...articleField('recurso_idioma').map(k=>[k,idiomasCatalogo[k]||k])]) : null;
const journal = articles ? select('Revista',[['','Todas'],...articleField('artigo_revista').map(k=>[k,k])]) : null;
const articleFormat = articles ? select('Formato de acesso',[['','Todos'],...Object.entries(formatosLivros)]) : null;
const language = books ? select('Idioma', [['','Todos'], ...Object.entries(idiomasCatalogo)
  .filter(([code]) => base.some(r => r.livro_idioma === code))]) : null;
const level = select('Nível de conhecimento',[['','Todos os níveis'],
  ...Object.keys(coresNivel).map(label=>[label,label])]);
const format = books ? select('Formato de acesso', [['','Todos'], ...Object.entries(formatosLivros)]) : null;
const ecosystem=packages?select('Ecossistema',[['','Todos'],...[...new Set(base.map(r=>r.ecossistema).filter(Boolean))].sort().map(v=>[v,v])]):null;
if(videosOnly){type.parentElement.hidden=true;year.parentElement.hidden=true}
const sub=el.dataset.tema==='escrita-cientifica'?select('Seção do artigo',[['','Todas'],...Object.entries(subcats)]):null;
if(sub){const selected=new URLSearchParams(location.search).get('subcategoria');if(Object.hasOwn(subcats,selected))sub.value=selected;}
const order=select('Ordenação',[['recent','Mais recentes'],['old','Mais antigos'],['title','Título (A–Z)']]);
if(videosOnly){
  const alphabetical = node('option','','Pacote (A–Z)');
  alphabetical.value='package';
  order.prepend(alphabetical);
  order.value='package';
} else if(packages)order.value='title';
const clear=node('button','catalog-clear','Limpar filtros');clear.type='button';panel.append(clear);
function render(){out.replaceChildren();const query=norm(input.value).trim().replace(/\s+/g,' ');const terms=query.split(/\s+/).filter(Boolean);const hits=base.filter(r=>(!selectedPackage||r.id===selectedPackage)&&(!selectedVideo||r.video_id===selectedVideo)&&(!guideLanguage?.value||r.recurso_idioma===guideLanguage.value)&&(!articleLanguage?.value||r.recurso_idioma===articleLanguage.value)&&(!journal?.value||r.artigo_revista===journal.value)&&(!articleFormat?.value||articleFormats(r).includes(articleFormat.value))&&(!type.value||r.tipo===type.value)&&(!area.value||tags(r).includes(area.value))&&(!year.value||r.ano===year.value)&&(!language?.value||r.livro_idioma===language.value)&&(!level.value||niveisConhecimento(r).includes(level.value))&&(!format?.value||formatosLivro(r).includes(format.value))&&(!ecosystem||!ecosystem.value||r.ecossistema===ecosystem.value)&&(!sub||!sub.value||subs(r).includes(sub.value))&&terms.every(t=>searchable.get(r).includes(t)));hits.sort((a,b)=>(query ? searchRank(a,query)-searchRank(b,query) : 0) || (order.value==='package'?videoNames(a)[0].localeCompare(videoNames(b)[0],'pt-BR')||a.titulo.localeCompare(b.titulo,'pt-BR'):order.value==='title'?a.titulo.localeCompare(b.titulo,'pt-BR'):order.value==='old'?(Number(a.ano)||Infinity)-(Number(b.ano)||Infinity):(Number(b.ano)||0)-(Number(a.ano)||0)));count.textContent=resumoFiltrado(hits.length,base.length);
if(!hits.length){out.append(node('div','catalog-empty',selectedReference?'Referência não encontrada no catálogo.':base.length?'Nenhuma referência corresponde aos filtros.':'As referências desta seção serão disponibilizadas após revisão editorial.'));return}
for(const r of hits){const card=node('article','reference-card');card.append(node('div','reference-meta',[tipos[r.tipo]||r.tipo,r.ano,r.ecossistema,idiomasCatalogo[r.livro_idioma],r.artigo_revista,r.artigo_tipo,r.artigo_colecao,
  r.recurso_idioma ? idiomasCatalogo[r.recurso_idioma] : '',
  isVideo(r) && Math.floor(Number(r.video_segundos)/60)+':'+String(Number(r.video_segundos)%60).padStart(2,'0')].filter(Boolean).join(' · ')),node('h2','reference-title',r.titulo));
const levels = niveisConhecimento(r);
if (levels.length) {
  const group = node('div','catalog-levels');
  group.setAttribute('aria-label','Nível de conhecimento atribuído pela curadoria do Iris');
  for (const label of levels) group.append(node('span','catalog-level catalog-level--'+coresNivel[label],label));
  card.append(group);
}if (r.autores) {
  const authors = r.tipo === 'pacotes-r'
    ? packageAuthors(r.autores)
    : r.autores.replace(/;\s*/g, ', ');
  if (r.tipo === 'pacotes-r' && authors.length > 200) {
    const details = node('details', 'reference-authors');
    details.append(node('summary', '', 'Autores'), node('p', '', authors));
    card.append(details);
  } else card.append(node('p', 'reference-authors', authors));
}if(isVideo(r))card.append(node('p','reference-authors',videoNames(r).join(', ')));if(r.descricao)card.append(node('p','reference-description',r.descricao));const topics=node('div','reference-topics');const root=el.dataset.source.startsWith('../')?'../':'';for(const t of tags(r)){if(!Object.hasOwn(temas,t))continue;const a=node('a','',temas[t]);a.href=urlTema(t,root);topics.append(a)}for(const t of subs(r)){if(!Object.hasOwn(subcats,t))continue;const a=node('a','',subcats[t]);a.href=root+'temas/escrita-cientifica.html?subcategoria='+encodeURIComponent(t)+'#catalogo';topics.append(a)}if(topics.children.length)card.append(topics);if (r.artigo_prerequisitos) card.append(node('p','reference-description','Conhecimento prévio: '+r.artigo_prerequisitos+'.'));
if (r.recurso_exemplos) card.append(node('p','reference-meta',r.recurso_usa_r ? 'Exemplos em R' : 'Inclui exemplos'));
if(isVideo(r))card.append(videoContent(r,root,packageIndex));
const related = videoIndex.get(r.id);
if (related?.length) {
  const section = node('section','package-videos');
  section.append(node('h3','','Videoaulas disponíveis'));
  const list = node('ul');
  for (const lesson of related) {
    const item = node('li');
    const a = node('a','',lesson.titulo);
    a.href = root + 'materiais/videoaulas-r.html?video=' + encodeURIComponent(lesson.video_id);
    item.append(a);
    list.append(item);
  }
  section.append(list);
  card.append(section);
}
const acesso = acessos[r.id];
if (acesso && Object.hasOwn(mensagensAcesso, acesso.tipo)) {
  card.append(node('p','reference-description', [mensagensAcesso[acesso.tipo], acesso.versao, acesso.licenca,
    acesso.instituicao, acesso.cobertura_capes].filter(Boolean).join(' ')));
}
const links=node('div','reference-links');const seen=new Set();for(const [label,url] of acesso ? linksAcesso(r, acesso) : r.tipo === 'pacotes-r' ? packageLinks(r) : livroIntegral(r) ? linksLivro(r) : r.tipo === 'guias' ? guideLinks(r) : isVideo(r) ? [['Assistir no YouTube',r.url]]
  : r.artigo_status === 'fonte-candidata' ? [['DOI',r.url],['PDF externo (fonte candidata)',r.texto_integral]] : r.artigo_status === 'restrito' ? [['Resumo (PubMed)',r.url],['DOI (acesso institucional pode ser necessário)','https://doi.org/'+r.doi]] : r.artigo_status === 'integral-confirmado' ? [['Ler artigo integral',r.artigo_html],['Acessar PDF',r.artigo_pdf],
  ['DOI',r.doi ? 'https://doi.org/'+r.doi : ''],['Correção editorial',r.artigo_correcao ? 'https://doi.org/'+r.artigo_correcao : '']] : [['Fonte original',r.url],['Texto integral',r.texto_integral],['DOI',r.doi?(/^https?:\/\//i.test(r.doi)?r.doi:'https://doi.org/'+r.doi.replace(/^doi:\s*/i,'')):'']]){try{const u=new URL(url);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)continue;const key=u.href.replace(/\/$/,'');if(seen.has(key))continue;seen.add(key);const a=node('a','',label+' ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';links.append(a)}catch{}}if(links.children.length)card.append(links);out.append(card)}}
input.addEventListener('input',()=>{selectedPackage='';selectedVideo='';render()});for(const s of [type,area,year,order,sub,ecosystem,language,level,format,articleLanguage,journal,articleFormat,guideLanguage].filter(Boolean))s.addEventListener('change',render);clear.addEventListener('click',()=>{selectedPackage='';selectedVideo='';input.value='';if(!type.disabled)type.value='';if(!area.disabled)area.value='';year.value='';if(sub)sub.value='';if(ecosystem)ecosystem.value='';for(const filter of [language,level,format,articleLanguage,journal,articleFormat,guideLanguage].filter(Boolean))filter.value='';order.value=videosOnly?'package':packages?'title':'recent';render()});render();
}catch{count.textContent='';out.append(node('div','catalog-empty',location.protocol==='file:'?'Não foi possível carregar os dados locais. Baixe novamente a prévia completa.':'Não foi possível carregar o catálogo. Tente novamente.'))}
});

// Contador da página inicial: calculado a partir do mesmo catálogo das páginas internas.
document.querySelectorAll('[data-acervo-total]').forEach(async el=>{
  try {
    const csv=await carregarCSVIris(el.dataset.source);
    el.textContent=String(totalUnicoCSV(csv));
  } catch {
    el.textContent='—';
    el.setAttribute('title','Não foi possível carregar a contagem do acervo');
  }
});
