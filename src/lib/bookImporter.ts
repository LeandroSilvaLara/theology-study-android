export interface ImportedBookData {
  urlOrigem: string;
  titulo: string;
  autor: string;
  capaUrl: string;
  dataPublicacao: string;
  sinopse: string;
  isbn: string;
  paginas: string;
  editora: string;
  edicao: string;
  formato: string;
  idioma: string;
  fichaTecnica: Record<string, string>;
}

export interface BookImportPayload {
  sucesso: boolean;
  dados?: ImportedBookData;
  erro?: string;
}

function fixImportedText(value: string): string {
  let text = value
    .replace(/Ã¡/g, 'á')
    .replace(/Ã£/g, 'ã')
    .replace(/Ã¢/g, 'â')
    .replace(/Ã©/g, 'é')
    .replace(/Ãª/g, 'ê')
    .replace(/Ã­/g, 'í')
    .replace(/Ã³/g, 'ó')
    .replace(/Ã´/g, 'ô')
    .replace(/Ãº/g, 'ú')
    .replace(/Ãµ/g, 'õ')
    .replace(/Ã§/g, 'ç')
    .replace(/Ã‰/g, 'É')
    .replace(/â/g, '–')
    .replace(/â/g, '“')
    .replace(/â/g, '”');
  text = text
    .replace(/obrigatï¿½rias/g, 'obrigatórias')
    .replace(/sermï¿½o/g, 'sermão')
    .replace(/bï¿½blico/g, 'bíblico')
    .replace(/ï¿½/g, '')
    .replace(/pregaÃ§Ã£o/g, 'pregação')
    .replace(/pregaï¿½ï¿½o/g, 'pregação')
    .replace(/relevï¿½ncia/g, 'relevância')
    .replace(/audiï¿½ncia/g, 'audiência')
    .replace(/teolï¿½gica/g, 'teológica')
    .replace(/homilï¿½tica/g, 'homilética')
    .replace(/homilï¿½tico/g, 'homilético')
    .replace(/evangï¿½lica/g, 'evangélica')
    .replace(/missï¿½o/g, 'missão')
    .replace(/cristï¿½os/g, 'cristãos')
    .replace(/convicï¿½ï¿½o/g, 'convicção')
    .replace(/nï¿½o/g, 'não')
    .replace(/pï¿½s-modernismo/g, 'pós-modernismo')
    .replace(/ebuliï¿½ï¿½o/g, 'ebulição')
    .replace(/aplicaï¿½ï¿½o/g, 'aplicação')
    .replace(/proclamaï¿½ï¿½o/g, 'proclamação')
    .replace(/bï¿½blicas/g, 'bíblicas')
    .replace(/propria/g, 'própria')
    .replace(/pï¿½ginas/g, 'páginas')
    .replace(/coraï¿½ï¿½o/g, 'coração')
    .replace(/compreensï¿½o/g, 'compreensão')
    .replace(/simplesmente/g, 'simplesmente');
  return text;
}

function normalizeImportedData(dados: ImportedBookData): ImportedBookData {
  return {
    ...dados,
    urlOrigem: fixImportedText(dados.urlOrigem),
    titulo: fixImportedText(dados.titulo),
    autor: fixImportedText(dados.autor),
    capaUrl: fixImportedText(dados.capaUrl),
    dataPublicacao: fixImportedText(dados.dataPublicacao),
    sinopse: fixImportedText(dados.sinopse),
    isbn: fixImportedText(dados.isbn),
    paginas: fixImportedText(dados.paginas),
    editora: fixImportedText(dados.editora),
    edicao: fixImportedText(dados.edicao),
    formato: fixImportedText(dados.formato),
    idioma: fixImportedText(dados.idioma),
    fichaTecnica: Object.fromEntries(
      Object.entries(dados.fichaTecnica ?? {}).map(([key, value]) => [
        fixImportedText(key),
        fixImportedText(value),
      ]),
    ),
  };
}

export async function importarLivroPorUrl(url: string): Promise<ImportedBookData> {
  const configuredBaseUrl = String(import.meta.env.VITE_BOOK_EXTRACTOR_URL || '').trim().replace(/\/$/, '');
  const useRelativeApi = !configuredBaseUrl || configuredBaseUrl === '/';
  const baseUrl = useRelativeApi ? '' : configuredBaseUrl;

  let resposta: Response;
  try {
    resposta = await fetch(`${baseUrl}/api/livros/extrair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
  } catch {
    throw new Error('Não foi possível conectar ao servidor de importação. Reinicie o servidor com "npm run dev".');
  }

  let payload: BookImportPayload;
  try {
    payload = await resposta.json() as BookImportPayload;
  } catch {
    throw new Error(`Falha ao interpretar a resposta do servidor (HTTP ${resposta.status}).`);
  }
  if (!resposta.ok || !payload.sucesso || !payload.dados) {
    throw new Error(payload.erro || 'Não foi possível importar os dados da página.');
  }
  return normalizeImportedData(payload.dados);
}
