# PDF Fusion

Suíte de ferramentas de PDF e Office que roda no próprio navegador, no estilo iLovePDF: sem cadastro, sem limites e sem enviar seus arquivos para nenhum servidor.

## Ferramentas (32)

### Organizar PDF

| Ferramenta | O que faz |
| --- | --- |
| **Unir PDF** | Junta vários PDFs em um só, com reordenação por arrastar ou setas |
| **Dividir PDF** | Divide por intervalos personalizados (`1-3, 4-6`) ou a cada N páginas (ZIP quando gera vários) |
| **Remover páginas** | Apaga páginas específicas e gera um novo PDF sem elas |
| **Extrair páginas** | Salva apenas as páginas escolhidas, em um PDF único ou um PDF por página (ZIP) |
| **Organizar páginas** | Miniaturas das páginas: reordenar, girar, remover, selecionar e extrair |
| **Escanear para PDF** | Usa a câmera do celular (ou fotos enviadas) e monta um PDF em A4 |

### Otimizar PDF

| Ferramenta | O que faz |
| --- | --- |
| **Comprimir PDF** | Reduz o tamanho do arquivo rasterizando as páginas em JPEG (níveis alta, recomendado e forte) |
| **Reparar PDF** | Reconstrói a estrutura do arquivo; se estiver muito danificado, recria as páginas como imagem |
| **OCR PDF** | Reconhece texto em PDFs digitalizados (português, inglês ou ambos) e gera um PDF pesquisável + `.txt` |

### Converter do PDF

| Ferramenta | O que faz |
| --- | --- |
| **PDF para Imagem** | Converte páginas em PNG ou JPG (resolução e qualidade ajustáveis) |
| **PDF para Texto** | Extrai todo o texto para um arquivo `.txt` |
| **PDF para Word** | Gera um `.docx` editável com parágrafos e quebras de página |
| **PDF para Excel** | Transforma as linhas do PDF em uma planilha `.xlsx` |
| **PDF para PowerPoint** | Cada página vira um slide `.pptx` |
| **PDF para PDF/A** | Gera um PDF/A-1b simplificado com metadados e páginas em imagem (arquivamento) |
| **PDF para Markdown** | Converte o texto em `.md`, identificando títulos, listas e parágrafos |

### Converter para PDF

| Ferramenta | O que faz |
| --- | --- |
| **Imagem para PDF** | Monta um PDF a partir de JPG, PNG ou WebP (A4 retrato/paisagem ou tamanho da imagem) |
| **Word para PDF** | Converte `.docx` em PDF com títulos, negrito/itálico, alinhamento, tabelas e quebras de página |
| **Excel para PDF** | Converte `.xlsx`, `.xls` e `.csv` em PDF, com colunas proporcionais e orientação automática |
| **PowerPoint para PDF** | Converte `.pptx` em PDF com fundo, formas, textos e imagens de cada slide |
| **HTML para PDF** | Converte um trecho de HTML (ou página simples) em PDF A4 |

### Editar PDF

| Ferramenta | O que faz |
| --- | --- |
| **Rotacionar PDF** | Gira páginas (todas ou um intervalo) em 90°, 180° ou 270°, com prévia |
| **Numerar páginas** | Adiciona numeração no topo ou rodapé, com formato, tamanho, página inicial e intervalo |
| **Marca d'água** | Aplica texto em diagonal, horizontal ou mosaico, com cor, tamanho, opacidade e páginas |
| **Recortar PDF** | Ajusta a área visível (CropBox) arrastando a moldura sobre a prévia |
| **Editar PDF** | Adiciona textos, imagens e retângulos sobre as páginas, arrastando e redimensionando |
| **Formulários PDF** | Lista e preenche campos de formulário (texto, caixas de seleção, listas), com opção de achatar |

### Segurança e documentos

| Ferramenta | O que faz |
| --- | --- |
| **Proteger PDF** | Coloca senha de abertura (AES-256) e restringe impressão, cópia e edição |
| **Desbloquear PDF** | Remove a senha de abertura de um PDF (com a senha correta) |
| **Assinar PDF** | Desenhe a assinatura na tela ou envie uma imagem e posicione no documento (com data opcional) |
| **Redigir PDF** | Tarja áreas confidenciais substituindo o conteúdo por blocos pretos |
| **Comparar PDF** | Mostra lado a lado o que mudou entre duas versões, com estatísticas e relatório `.txt` |

Tudo é processado localmente no navegador com [pdf-lib (@cantoo/pdf-lib)](https://github.com/cantoo-scribe/pdf-lib), [PDF.js](https://mozilla.github.io/pdf.js/), [JSZip](https://stuk.github.io/jszip/), [SheetJS](https://sheetjs.com/), [PptxGenJS](https://gitbrent.github.io/PptxGenJS/), [html2canvas](https://html2canvas.hertzen.com/) e [Tesseract.js](https://tesseract.projectnaptha.com/), todos hospedados no próprio repositório (`vendor/`) — o app funciona **offline** depois do primeiro acesso (PWA). OCR e HTML para PDF só carregam essas bibliotecas quando a ferramenta é usada.

## Interface

- Visual limpo e profissional (fundo neutro, destaque vermelho, cartões brancos), sem badges nem degradês chamativos; tema claro e escuro (detecta a preferência do sistema e permite alternar pelo botão no cabeçalho).
- Home com busca por ferramenta (atalho `/`), filtros por categoria e cartões agrupados por seção.
- Toda ação do usuário tem animação: ripple ao tocar/clicar, cartões com entrada em cascata, botões que reagem ao toque, spinner no ícone de tema, toasts animados, entradas de arquivo/resultado e transição entre páginas (View Transitions API). Com "reduzir movimento" ativo no sistema, as animações são desligadas.
- Layout responsivo para celular e desktop, acessível por teclado (dropzone com Enter/Espaço, rótulos ARIA, skip link).
- Toda a interface em pt-BR.

## Segurança e privacidade

- Nenhum arquivo sai do dispositivo (não há backend).
- PDFs protegidos por senha são detectados: as ferramentas que não abrem arquivos criptografados recusam com aviso claro, e Desbloquear PDF valida a senha antes de remover.
- Nomes de arquivos são inseridos como texto (sem `innerHTML`), evitando XSS.
- O HTML para PDF roda em iframe isolado sem execução de scripts.
- URLs de download são revogadas ao trocar de ferramenta.

## Como rodar localmente

```bash
cd Meusprojetos/pdf-fusion
python -m http.server 8123
# abra http://127.0.0.1:8123
```

> Abrir o `index.html` direto pelo disco funciona na maioria dos casos, mas servir por HTTP é recomendado (necessário para o worker do PDF.js e para o modo offline).

## Publicar

É um site estático puro, sem build. Basta publicar a pasta na Vercel (ou GitHub Pages / Netlify):

- **Vercel**: importe o repositório e use as configurações padrão de site estático (sem framework, sem comando de build).
- **Netlify / GitHub Pages**: publique a raiz da pasta como está.

## Estrutura

```
index.html          página única (shell, meta tags, PWA)
styles.css          design system: temas claro/escuro, componentes, animações, responsivo
js/core.js          utilitários: upload, intervalos de páginas, downloads, ZIP, reordenação
js/tools.js         as 16 ferramentas base (unir, dividir, converter, editar...)
js/tools-extra.js   as 16 novas ferramentas + helpers compartilhados (OCR, redigir, assinar...)
js/app.js           roteador por hash (#/unir, #/dividir...), home, busca, tema e animações
vendor/             pdf-lib (@cantoo), pdf.js, pdf.worker, jszip, xlsx (SheetJS), pptxgen (PptxGenJS)
vendor/tesseract/   Tesseract.js (OCR local), core WASM e idiomas por/eng
vendor/html2canvas.min.js  usado só por HTML para PDF
sw.js               service worker (offline)
manifest.json       PWA
icon.svg            ícone
```

## Limitações conhecidas

- Conversões para Office (Word/Excel/PowerPoint) e de Office para PDF são feitas sem servidor: trabalham com o conteúdo textual/visual básico e não reproduzem 100% das fontes, macros e efeitos avançados de cada suíte.
- PDFs digitalizados (imagem) não têm texto extraível em PDF para Texto/Word/Excel/Markdown; nesses casos use **OCR PDF** primeiro (ou PDF para Imagem).
- A compressão, o PDF para PDF/A e o reparo em modo de emergência rasterizam as páginas; o texto deixa de ser selecionável no arquivo gerado. O PDF/A é um A1b simplificado (metadados XMP, OutputIntent sRGB e páginas em imagem, sem perfil ICC incorporado).
- **OCR PDF** roda 100% no dispositivo com Tesseract.js (SIMD quando suportado): páginas muito inclinadas, fontes decorativas ou fotos escuras podem reduzir a precisão. O texto fica invisível sobre a imagem original (camada pesquisável) e também é exportado em `.txt`.
- **Assinar PDF** adiciona a assinatura como imagem (não é certificado digital ICP-Brasil).
- **Redigir PDF** cobre as áreas com blocos pretos e regenera as páginas marcadas como imagem; as páginas sem marcações preservam o texto original.
- **Escanear para PDF** precisa da câmera do dispositivo (exige HTTPS ou localhost no navegador); sem permissão, dá para enviar fotos da galeria.
- **HTML para PDF** renderiza com html2canvas: não carrega recursos externos (imagens/fontes por URL) e o resultado é em imagem; scripts no HTML não são executados.
- **Formulários PDF** preenche campos AcroForm simples (texto, caixa de seleção, lista, opções); botões e assinaturas digitais (campos `/Sig`) são ignorados.
- **Reparar PDF** primeiro tenta reescrever a estrutura do arquivo; se não for possível e o PDF.js conseguir abrir, recria as páginas como imagem. Arquivos truncados demais não têm como ser recuperados.

### O que ficou de fora (por decisão)

- **Resumidor com IA e Tradução** do iLovePDF: exigiriam APIs pagas/modelos externos, o que contraria a proposta de funcionar offline e sem custo.
- **Workflows** (encadear várias tarefas em um PDF só): não incluído nesta versão.

---

Desenvolvido por Kaynan Monteiro.
