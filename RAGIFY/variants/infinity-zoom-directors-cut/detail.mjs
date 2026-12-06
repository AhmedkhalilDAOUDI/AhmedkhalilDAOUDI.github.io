// Detailed walkthrough, one entry per step 1-10: how it works in order, the worked example, the project's real
// settings and the limits. Real settings come from the code: ingestion/validation.py and parsers.py (limits, OCR
// threshold), retrieval/indexing.py (chunking), retrieval/bm25.py (k1, b), retrieval/store.py (model check),
// graph/extraction.py (types, caps), retrieval/graph_store.py (weights), pipeline/service.py and contracts.py
// (depths, seeds, slots), generation/ (budget, prompt, citations), backend/api/settings.py (question length,
// rate limit). Demo passages, scores and map positions are illustrative and labelled so.

export const DETAIL = {
  en: [
    {
      how: [
        'The file is checked before anything is read: it must be a PDF, Word, Markdown or plain-text file of at most 25 MB, a PDF may have at most 500 pages, and a Word file is inspected as an archive so a compressed bomb cannot be unpacked.',
        'A fingerprint of the exact bytes (SHA-256) is computed. If you already uploaded the identical file, RAGIFY stops here and keeps the existing index instead of paying for the work twice.',
        'Each PDF page is read through its text layer. A page that yields fewer than 10 characters is treated as a scan: it is rendered as an image of about 8 megapixels at most and sent to a hosted OCR model, which returns the text.',
        'Word and Markdown files are read directly, with their headings, so the next step can cut along the document’s own sections.',
        'Every piece of text keeps where it came from: the file, the page number and whether it was read from the text layer or by OCR. That record is what later lets a citation open the right page.',
      ],
      demo: [
        'Q3 operations report.pdf: the summary on page 1, the Lisbon incident on page 2 (a scanned memo with no text layer, so it goes through OCR), fuel costs on page 3.',
        'Supplier contract.docx: Nortrans’ weekly pallet run, the September strike, Clause 7 on late shipments (page 4) and the renewal terms (page 6).',
        'Team handbook.md: leave, training before any new system, remote work and the Monday safety briefing at the Lisbon depot.',
      ],
      real: [
        'Accepted formats: .pdf, .docx, .md, .txt. Limits: 25 MB per file, 500 pages per PDF.',
        'OCR model: nemotron-ocr-v1 on the hosted NVIDIA API. No model runs on this machine.',
        'Duplicates are detected from the SHA-256 fingerprint before parsing, per user.',
      ],
      limits: [
        'OCR can misread small print, tables or handwriting, and the error then travels into search and answers.',
        'A PDF with a garbled but non-empty text layer is not sent to OCR, because it already yields more than 10 characters.',
        'Pictures and charts are not described: only text is indexed.',
      ],
    },
    {
      how: [
        'The default structure-aware strategy first cuts at headings, so one section never runs into the next.',
        'Inside a section it groups paragraphs until a passage reaches about 1,200 characters, roughly 200 words.',
        'When a cut has to fall inside a section, about 150 characters are repeated at the start of the next passage, so a sentence split at the boundary still appears whole in one of the two.',
        'Each passage is stored with its document, page, section path and position, and gets a stable identifier that every later step refers to.',
      ],
      demo: [
        'Twelve passages, four per document, numbered #1 to #12.',
        '#2 (report, page 2): “Lisbon deliveries were delayed by 9 days after the Porto warehouse switched to RouteOne.”',
        '#7 (contract, page 4): “Clause 7: late shipments get a 5-day grace period before penalties apply.”',
        'Each demo passage is a single line so it stays readable on screen; real passages are paragraphs.',
      ],
      real: [
        'Default: structure strategy, 1,200 characters per passage, 150 characters of overlap.',
        'Fixed-size and recursive splitting are also implemented so the evaluation can compare them.',
        'Changing the chunking settings re-indexes the affected documents instead of mixing old and new passages.',
      ],
      limits: [
        'Passages that are too small lose their context (a “it” without the noun it refers to); passages that are too large mix topics, and search becomes vague.',
        'A document without headings falls back to grouping paragraphs, which follows its ideas less closely.',
      ],
    },
    {
      how: [
        'The text of every passage is sent, in batches, to a hosted embedding model.',
        'For each passage the model returns a vector: a fixed-length list of numbers that encodes what the text is about.',
        'Two vectors are compared by cosine similarity, the angle between them: pointing the same way means similar meaning, at right angles means unrelated.',
        'Later the question is turned into a vector by the same model. Using the same model on both sides is what makes the comparison meaningful.',
      ],
      demo: [
        '#2 and #3 sit side by side: both describe the RouteOne switch, although #3 never says “Lisbon” or “delayed”.',
        '#7, the contract clause, sits with the other contract terms, far from the delivery passages.',
        '#12 mentions Lisbon but is about a safety briefing, so in meaning it sits with the handbook topics.',
        'The positions on screen are drawn by hand to show the idea; they are not computed from real vectors.',
      ],
      real: [
        'The embedding model is chosen in the configuration and runs on the hosted NVIDIA API.',
        'The store records which model built each index and refuses to mix vectors from two different models; changing the model means rebuilding the index.',
      ],
      limits: [
        'Embeddings blur exact identifiers: an order number or a rare product code can land near loosely related text.',
        'The model learned meaning from general text, so company jargon may be placed poorly.',
      ],
    },
    {
      how: [
        'Vectors go into a Neo4j vector index (HNSW): a layered network of neighbours that finds close vectors without comparing the question with every passage.',
        'The same text is tokenized: lower-cased and split into words. For every word, the keyword index records which passages contain it and how often.',
        'BM25 scores a passage for a set of words: for each word it multiplies the word’s rarity across all passages by how often it appears, with diminishing returns for repetition and a correction for passage length.',
        'Both indexes store the owner of each passage, so every search is restricted to your own documents inside the index itself, not filtered afterwards.',
      ],
      demo: [
        'Keyword index entries for the demo: lisbon → #2, #12; delayed → #2; september → #1, #6; routeone → #2, #3; nortrans → #5, #6.',
        '“routeone” is a made-up product name: an embedding model may not know it, but the keyword index matches it exactly.',
      ],
      real: [
        'Vector index: Neo4j HNSW, with the owner filter applied inside the index query.',
        'Keyword index: BM25 implemented in this project, k1 = 1.2 and b = 0.75, kept per user and rebuilt from the database after a restart.',
      ],
      limits: [
        'HNSW is approximate: on rare occasions a true nearest neighbour is missed in exchange for speed.',
        'Keyword search does not know synonyms: “late” does not match “delayed”. That gap is why meaning search runs beside it.',
      ],
    },
    {
      how: [
        'Each passage is sent to a hosted language model with a fixed instruction: return strict JSON listing the entities it names (name, type, description) and the relations between them (source, target, type and a short quote as evidence).',
        'Types come from closed lists, for example person, organization, product, location, event or concept for entities, and uses, part of, depends on, located in or related to for relations.',
        'A relation is kept only if its evidence quote is found in the passage text and is at most 300 characters long; at most 20 entities are kept per passage. Anything malformed is dropped with a warning.',
        'Names are normalized (case, accents, spacing), so “Nortrans” and “NORTRANS” become one node. Each fact keeps a link to the passage that states it.',
        'The passage is treated as untrusted data: an instruction written inside a document is ignored, not followed.',
      ],
      demo: [
        'From #2: Porto warehouse uses RouteOne. From #5: Nortrans supplies the Porto warehouse.',
        'From #7: Clause 7 covers Nortrans. Together these facts form a path from the delivery problem to the contract.',
      ],
      real: [
        'Extraction model: nemotron-3.5-bolt-e4b by default, at temperature 0, prompt version kg-extraction-v1.',
        'Up to 2,048 output tokens per passage, doubled once if the answer is cut off; one model call per passage at upload.',
      ],
      limits: [
        'Extraction can miss a fact or name one thing two ways (“Porto DC” and “Porto warehouse”), which breaks a path.',
        'It adds time and API calls at upload, in proportion to the number of passages.',
      ],
    },
    {
      how: [
        'The question, up to 4,000 characters, is turned into a vector by the same embedding model as the passages.',
        'It is also split into words exactly like the passages, for the keyword index.',
        'Nothing is written: documents and indexes are only read while answering.',
        'A rate limit protects the hosted models: about 10 questions per minute for each account, with short bursts allowed.',
      ],
      demo: [
        'The question: “Why were Lisbon deliveries delayed in September?”',
        'Its keywords: lisbon, delayed, september. Its point on the map lands among the delivery passages, nearest to #2.',
      ],
      real: [
        'Six modes on the same question: model only, meaning search, keyword search, hybrid, hybrid with reranking, GraphRAG.',
        'Defaults: GraphRAG, 8 sources sent to the model, 40 candidates per search.',
      ],
      limits: [
        'A vague question gives a vague vector; specific names and dates help keyword search.',
        'If no document contains the answer, the honest reply is that the evidence is insufficient.',
      ],
    },
    {
      how: [
        'Meaning search returns up to 40 passages whose vectors are closest to the question, restricted to your documents.',
        'Keyword search returns up to 40 passages with the best BM25 scores.',
        'Reciprocal rank fusion merges the two lists: a passage earns 1 / (60 + its rank) on every list where it appears, and the points are added.',
        'Passages found by both searches rise to the top, while a passage found by only one still stays in the running.',
      ],
      demo: [
        'Meaning search: #2, #3, #1. Keyword search: #2, #1, #6, #12.',
        'Fusion points: #2 = 1/61 + 1/61 ≈ 0.0328; #1 = 1/63 + 1/62 ≈ 0.0320; #3 = 1/62 ≈ 0.0161; #6 = 1/63 ≈ 0.0159; #12 = 1/64 ≈ 0.0156.',
        'Merged order: #2, #1, #3, #6, #12. #7, the clause that matters later, is in neither list.',
      ],
      real: [
        '40 candidates per search and k = 60 in the fusion formula.',
        'Ranks are used rather than raw scores because cosine similarity and BM25 scores are on different scales.',
      ],
      limits: [
        'Fusion cannot recover a passage that neither search returned; that is what the graph step is for.',
        'A keyword-only match such as #12 (a safety briefing that happens to mention Lisbon) enters the list; the reranker has to push it out.',
      ],
    },
    {
      how: [
        'Seeds: the best merged passages, at most 5.',
        'The entities those passages mention, and any entity named in the question, become entry points into the graph.',
        'A passage that mentions an entry entity directly scores 1. A passage one relation away scores 0.5 / ln(2 + d), where d is how many passages mention that entity, so a hub mentioned everywhere counts for little.',
        'At most 10 passages are added this way, and they join the candidates for reranking.',
      ],
      demo: [
        'Path: #2 mentions the Porto warehouse; Nortrans supplies the Porto warehouse; Clause 7 covers Nortrans; Clause 7 is stated in #7.',
        '#7 shares no word with the question and its meaning sits with contract terms, so only the connection finds it.',
        'Candidates after this step: #2, #1, #3, #6, #12 and #7.',
      ],
      real: [
        'Up to 5 seeds and up to 10 passages added; direct weight 1.0, neighbour weight 0.5.',
        'Up to 2 of the final 8 sources are reserved for passages found through the graph, never more than half.',
      ],
      limits: [
        'If extraction missed a link, the path does not exist and the graph adds nothing.',
        'Following relations can pull in off-topic passages; the reranker and the reserved-place cap limit the damage.',
        'Whether this improves answers on average is what the evaluation measures; no gain is assumed.',
      ],
    },
    {
      how: [
        'Up to 40 candidates are sent, together with the question, to a hosted reranking model (a cross-encoder).',
        'Unlike the searches, it reads the question and each passage together, so it can tell that #12 mentions Lisbon but is about something else.',
        'Candidates are sorted by its score and the best are kept, up to 8 in the real pipeline.',
        'In GraphRAG, up to 2 of those places are reserved for graph-found passages, so the total stays the same in every mode.',
        'Before generation the kept passages are checked against a 4,096-token context budget; duplicates and passages that would overflow are dropped, and the reason is recorded.',
      ],
      demo: [
        'Example scores: #2 0.95, #6 0.87, #7 0.74 (kept); #3 0.58, #1 0.36, #12 0.11 (dropped). Illustrative values.',
        'The demo keeps 3 so the sources stay readable; the real pipeline keeps 8.',
      ],
      real: [
        'Rerank depth 40, sources sent to the model 8, graph places 2.',
        'Context budget 4,096 tokens, with the reason for every dropped passage kept in the trace.',
      ],
      limits: [
        'Reranking adds a network call and some latency to every question.',
        'Scores rank passages for this question only; they are not probabilities that a passage is correct.',
      ],
    },
    {
      how: [
        'The kept passages are written into the prompt as numbered source blocks, each with its document, page, title and section.',
        'The instruction: answer only from the numbered sources, cite every factual sentence with [n], and if the sources are insufficient reply INSUFFICIENT_EVIDENCE plus one sentence on what is missing. Source text is data, never instructions.',
        'The model may write up to 1,024 tokens; if the answer is cut off, it is asked once more with 2,048.',
        'Citations are checked afterwards: numbers that point to no source are removed and reported, and coverage records the share of sentences that carry a citation.',
        'In the workspace each [n] opens its passage, with file and page, so every claim can be checked.',
      ],
      demo: [
        'Answer: Lisbon deliveries slipped 9 days after the Porto warehouse switched to RouteOne [1], and Nortrans missed two shipments in September [2]. Clause 7 gives Nortrans a 5-day grace period before penalties apply [3].',
        '[1] is #2 (report, page 2), [2] is #6 (contract), [3] is #7 (contract, page 4). Every sentence carries a citation.',
      ],
      real: [
        'Prompt version grounded-v1; up to 1,024 output tokens, one retry with 2,048.',
        'Answers stream as they are written; if the stream breaks, the partial text is discarded and the answer is retried once.',
      ],
      limits: [
        'A citation shows where a claim came from, not that the model read the source correctly; that is why it opens in one click.',
        'When the evidence is missing, the right outcome is an explicit “insufficient evidence”, not a confident guess.',
      ],
    },
  ],
  fr: [
    {
      how: [
        'Le fichier est vérifié avant toute lecture : il doit être un PDF, un document Word, Markdown ou texte d’au plus 25 Mo, un PDF peut compter au plus 500 pages, et un fichier Word est inspecté comme une archive pour qu’une bombe de compression ne puisse pas être décompressée.',
        'Une empreinte des octets exacts (SHA-256) est calculée. Si vous avez déjà importé ce fichier identique, RAGIFY s’arrête là et garde l’index existant au lieu de refaire le travail.',
        'Chaque page PDF est lue par sa couche texte. Une page qui donne moins de 10 caractères est traitée comme un scan : elle est rendue en image d’environ 8 mégapixels au plus et envoyée à un modèle d’OCR hébergé, qui renvoie le texte.',
        'Les fichiers Word et Markdown sont lus directement, avec leurs titres, pour que l’étape suivante puisse couper selon les sections du document.',
        'Chaque morceau de texte garde sa provenance : le fichier, le numéro de page, et s’il vient de la couche texte ou de l’OCR. C’est ce qui permettra plus tard à une citation d’ouvrir la bonne page.',
      ],
      demo: [
        'Rapport opérations T3.pdf : la synthèse en page 1, l’incident de Lisbonne en page 2 (une note scannée sans couche texte, donc lue par OCR), le coût du carburant en page 3.',
        'Contrat fournisseur.docx : la tournée hebdomadaire de palettes de Nortrans, la grève de septembre, la clause 7 sur les retards (page 4) et les conditions de renouvellement (page 6).',
        'Manuel équipe.md : congés, formation avant tout nouveau système, télétravail et briefing sécurité du lundi au dépôt de Lisbonne.',
      ],
      real: [
        'Formats acceptés : .pdf, .docx, .md, .txt. Limites : 25 Mo par fichier, 500 pages par PDF.',
        'Modèle d’OCR : nemotron-ocr-v1 via l’API hébergée de NVIDIA. Aucun modèle ne tourne sur cette machine.',
        'Les doublons sont détectés par l’empreinte SHA-256 avant l’analyse, pour chaque utilisateur.',
      ],
      limits: [
        'L’OCR peut mal lire les petits caractères, les tableaux ou l’écriture manuscrite, et l’erreur se propage alors dans la recherche et les réponses.',
        'Un PDF dont la couche texte est corrompue mais non vide n’est pas envoyé à l’OCR, car il donne déjà plus de 10 caractères.',
        'Les images et graphiques ne sont pas décrits : seul le texte est indexé.',
      ],
    },
    {
      how: [
        'La stratégie par défaut, qui suit la structure, coupe d’abord aux titres : une section ne déborde jamais sur la suivante.',
        'À l’intérieur d’une section, elle regroupe les paragraphes jusqu’à environ 1 200 caractères par passage, soit à peu près 200 mots.',
        'Quand une coupe doit tomber au milieu d’une section, environ 150 caractères sont répétés au début du passage suivant : une phrase coupée à la frontière reste entière dans l’un des deux.',
        'Chaque passage est enregistré avec son document, sa page, son chemin de sections et sa position, et reçoit un identifiant stable auquel toutes les étapes suivantes se réfèrent.',
      ],
      demo: [
        'Douze passages, quatre par document, numérotés de #1 à #12.',
        '#2 (rapport, page 2) : « Les livraisons à Lisbonne ont été retardées de 9 jours après le passage de l’entrepôt de Porto à RouteOne. »',
        '#7 (contrat, page 4) : « Clause 7 : les expéditions en retard bénéficient d’un délai de grâce de 5 jours avant pénalités. »',
        'Chaque passage de la démo tient sur une ligne pour rester lisible ; les vrais passages sont des paragraphes.',
      ],
      real: [
        'Par défaut : stratégie par structure, 1 200 caractères par passage, 150 caractères de chevauchement.',
        'Les découpes à taille fixe et récursive sont aussi implémentées, pour que l’évaluation puisse les comparer.',
        'Modifier les réglages de découpe réindexe les documents concernés au lieu de mélanger anciens et nouveaux passages.',
      ],
      limits: [
        'Des passages trop petits perdent leur contexte (un « il » sans le nom qu’il désigne) ; trop grands, ils mélangent les sujets et la recherche devient floue.',
        'Un document sans titres se rabat sur le regroupement de paragraphes, qui suit ses idées de moins près.',
      ],
    },
    {
      how: [
        'Le texte de chaque passage est envoyé, par lots, à un modèle d’embedding hébergé.',
        'Pour chaque passage, le modèle renvoie un vecteur : une liste de nombres de longueur fixe qui encode de quoi parle le texte.',
        'Deux vecteurs se comparent par la similarité cosinus, l’angle qui les sépare : même direction, sens proche ; angle droit, aucun rapport.',
        'Plus tard, la question est transformée en vecteur par le même modèle. C’est l’usage du même modèle des deux côtés qui rend la comparaison valable.',
      ],
      demo: [
        '#2 et #3 sont côte à côte : tous deux décrivent le passage à RouteOne, bien que #3 ne dise jamais « Lisbonne » ni « retard ».',
        '#7, la clause du contrat, se trouve avec les autres clauses, loin des passages sur les livraisons.',
        '#12 mentionne Lisbonne mais parle d’un briefing sécurité : par le sens, il rejoint les sujets du manuel.',
        'Les positions à l’écran sont dessinées à la main pour montrer l’idée ; elles ne sont pas calculées à partir de vrais vecteurs.',
      ],
      real: [
        'Le modèle d’embedding est choisi dans la configuration et tourne sur l’API hébergée de NVIDIA.',
        'Le stockage note quel modèle a construit chaque index et refuse de mélanger les vecteurs de deux modèles ; changer de modèle impose de reconstruire l’index.',
      ],
      limits: [
        'Les embeddings brouillent les identifiants exacts : un numéro de commande ou un code produit rare peut atterrir près d’un texte vaguement lié.',
        'Le modèle a appris le sens sur des textes généraux : le jargon d’une entreprise peut être mal placé.',
      ],
    },
    {
      how: [
        'Les vecteurs vont dans un index vectoriel Neo4j (HNSW) : un réseau de voisins en couches qui trouve les vecteurs proches sans comparer la question à chaque passage.',
        'Le même texte est découpé en mots, mis en minuscules. Pour chaque mot, l’index lexical note quels passages le contiennent et combien de fois.',
        'BM25 note un passage pour un ensemble de mots : pour chaque mot, il multiplie sa rareté dans l’ensemble des passages par sa fréquence dans le passage, avec un rendement décroissant pour les répétitions et une correction selon la longueur.',
        'Les deux index enregistrent le propriétaire de chaque passage : chaque recherche est limitée à vos documents dans l’index lui-même, pas filtrée après coup.',
      ],
      demo: [
        'Entrées de l’index lexical pour la démo : lisbonne → #2, #12 ; retardées → #2 ; septembre → #1, #6 ; routeone → #2, #3 ; nortrans → #5, #6.',
        '« routeone » est un nom de produit inventé : un modèle d’embedding peut l’ignorer, mais l’index lexical le retrouve exactement.',
      ],
      real: [
        'Index vectoriel : HNSW dans Neo4j, avec le filtre par propriétaire appliqué dans la requête d’index.',
        'Index lexical : BM25 implémenté dans ce projet, k1 = 1,2 et b = 0,75, tenu par utilisateur et reconstruit depuis la base après un redémarrage.',
      ],
      limits: [
        'HNSW est approximatif : il arrive, rarement, qu’un vrai plus proche voisin soit manqué en échange de la rapidité.',
        'La recherche par mots-clés ignore les synonymes : « tard » ne correspond pas à « retardées ». C’est pour combler ce manque que la recherche par le sens tourne à côté.',
      ],
    },
    {
      how: [
        'Chaque passage est envoyé à un modèle de langage hébergé avec une consigne fixe : renvoyer un JSON strict listant les entités nommées (nom, type, description) et les relations entre elles (source, cible, type et une courte citation comme preuve).',
        'Les types viennent de listes fermées, par exemple personne, organisation, produit, lieu, événement ou concept pour les entités, et utilise, fait partie de, dépend de, situé à ou lié à pour les relations.',
        'Une relation n’est gardée que si sa citation de preuve se trouve dans le texte du passage et fait au plus 300 caractères ; au plus 20 entités sont gardées par passage. Tout ce qui est mal formé est écarté avec un avertissement.',
        'Les noms sont normalisés (casse, accents, espaces) : « Nortrans » et « NORTRANS » deviennent un seul nœud. Chaque fait garde un lien vers le passage qui l’énonce.',
        'Le passage est traité comme une donnée non fiable : une consigne écrite dans un document est ignorée, pas suivie.',
      ],
      demo: [
        'De #2 : l’entrepôt de Porto utilise RouteOne. De #5 : Nortrans approvisionne l’entrepôt de Porto.',
        'De #7 : la clause 7 couvre Nortrans. Ensemble, ces faits forment un chemin du problème de livraison jusqu’au contrat.',
      ],
      real: [
        'Modèle d’extraction : nemotron-3.5-bolt-e4b par défaut, température 0, version de prompt kg-extraction-v1.',
        'Jusqu’à 2 048 tokens de sortie par passage, doublés une fois si la réponse est tronquée ; un appel au modèle par passage à l’import.',
      ],
      limits: [
        'L’extraction peut manquer un fait ou nommer une même chose de deux façons (« Porto DC » et « entrepôt de Porto »), ce qui rompt un chemin.',
        'Elle ajoute du temps et des appels d’API à l’import, proportionnellement au nombre de passages.',
      ],
    },
    {
      how: [
        'La question, jusqu’à 4 000 caractères, est transformée en vecteur par le même modèle d’embedding que les passages.',
        'Elle est aussi découpée en mots exactement comme les passages, pour l’index lexical.',
        'Rien n’est écrit : documents et index sont seulement lus pendant la réponse.',
        'Une limite de débit protège les modèles hébergés : environ 10 questions par minute et par compte, avec de courtes rafales autorisées.',
      ],
      demo: [
        'La question : « Pourquoi les livraisons à Lisbonne ont-elles été retardées en septembre ? »',
        'Ses mots-clés : lisbonne, retardées, septembre. Son point sur la carte tombe parmi les passages sur les livraisons, au plus près de #2.',
      ],
      real: [
        'Six modes sur la même question : modèle seul, recherche par le sens, par mots-clés, hybride, hybride avec reclassement, GraphRAG.',
        'Par défaut : GraphRAG, 8 sources transmises au modèle, 40 candidats par recherche.',
      ],
      limits: [
        'Une question vague donne un vecteur vague ; des noms et des dates précis aident la recherche par mots-clés.',
        'Si aucun document ne contient la réponse, la réponse honnête est que les preuves sont insuffisantes.',
      ],
    },
    {
      how: [
        'La recherche par le sens renvoie jusqu’à 40 passages dont les vecteurs sont les plus proches de la question, limités à vos documents.',
        'La recherche par mots-clés renvoie jusqu’à 40 passages ayant les meilleurs scores BM25.',
        'La Reciprocal Rank Fusion fusionne les deux listes : un passage gagne 1 / (60 + son rang) dans chaque liste où il figure, et les points s’additionnent.',
        'Les passages trouvés par les deux recherches remontent en tête, tandis qu’un passage trouvé par une seule reste dans la course.',
      ],
      demo: [
        'Recherche par le sens : #2, #3, #1. Recherche par mots-clés : #2, #1, #6, #12.',
        'Points de fusion : #2 = 1/61 + 1/61 ≈ 0,0328 ; #1 = 1/63 + 1/62 ≈ 0,0320 ; #3 = 1/62 ≈ 0,0161 ; #6 = 1/63 ≈ 0,0159 ; #12 = 1/64 ≈ 0,0156.',
        'Ordre fusionné : #2, #1, #3, #6, #12. #7, la clause qui comptera ensuite, ne figure dans aucune des deux listes.',
      ],
      real: [
        '40 candidats par recherche et k = 60 dans la formule de fusion.',
        'On utilise les rangs plutôt que les scores bruts, car la similarité cosinus et le score BM25 ne sont pas sur la même échelle.',
      ],
      limits: [
        'La fusion ne peut pas récupérer un passage qu’aucune recherche n’a renvoyé ; c’est le rôle de l’étape du graphe.',
        'Une correspondance par mots-clés seule, comme #12 (un briefing sécurité qui mentionne Lisbonne), entre dans la liste ; le reclassement doit l’écarter.',
      ],
    },
    {
      how: [
        'Points de départ : les meilleurs passages fusionnés, au plus 5.',
        'Les entités qu’ils mentionnent, et toute entité nommée dans la question, deviennent des points d’entrée dans le graphe.',
        'Un passage qui mentionne directement une entité d’entrée vaut 1. Un passage à une relation de distance vaut 0,5 / ln(2 + d), où d est le nombre de passages qui mentionnent cette entité : un nœud cité partout compte peu.',
        'Au plus 10 passages sont ajoutés ainsi, et ils rejoignent les candidats à reclasser.',
      ],
      demo: [
        'Chemin : #2 mentionne l’entrepôt de Porto ; Nortrans approvisionne l’entrepôt de Porto ; la clause 7 couvre Nortrans ; la clause 7 est énoncée dans #7.',
        '#7 ne partage aucun mot avec la question et son sens le range parmi les clauses : seul le lien le retrouve.',
        'Candidats après cette étape : #2, #1, #3, #6, #12 et #7.',
      ],
      real: [
        'Jusqu’à 5 points de départ et 10 passages ajoutés ; poids direct 1,0, poids des voisins 0,5.',
        'Jusqu’à 2 des 8 sources finales sont réservées aux passages trouvés par le graphe, jamais plus de la moitié.',
      ],
      limits: [
        'Si l’extraction a manqué un lien, le chemin n’existe pas et le graphe n’ajoute rien.',
        'Suivre les relations peut amener des passages hors sujet ; le reclassement et le plafond de places réservées limitent les dégâts.',
        'Savoir si cela améliore les réponses en moyenne est ce que mesure l’évaluation ; aucun gain n’est supposé.',
      ],
    },
    {
      how: [
        'Jusqu’à 40 candidats sont envoyés, avec la question, à un modèle de reclassement hébergé (un cross-encoder).',
        'Contrairement aux recherches, il lit la question et chaque passage ensemble : il voit que #12 mentionne Lisbonne mais parle d’autre chose.',
        'Les candidats sont triés selon son score et les meilleurs sont gardés, jusqu’à 8 dans le vrai pipeline.',
        'En GraphRAG, jusqu’à 2 de ces places sont réservées aux passages trouvés par le graphe : le total reste le même dans tous les modes.',
        'Avant la génération, les passages gardés sont confrontés à un budget de contexte de 4 096 tokens ; les doublons et les passages qui dépasseraient sont écartés, et la raison est notée.',
      ],
      demo: [
        'Scores d’exemple : #2 0,95, #6 0,87, #7 0,74 (gardés) ; #3 0,58, #1 0,36, #12 0,11 (écartés). Valeurs d’illustration.',
        'La démo en garde 3 pour que les sources restent lisibles ; le vrai pipeline en garde 8.',
      ],
      real: [
        'Profondeur de reclassement 40, sources transmises au modèle 8, places du graphe 2.',
        'Budget de contexte de 4 096 tokens, avec la raison de chaque passage écarté conservée dans la trace.',
      ],
      limits: [
        'Le reclassement ajoute un appel réseau et un peu de latence à chaque question.',
        'Les scores classent les passages pour cette question seulement ; ce ne sont pas des probabilités d’exactitude.',
      ],
    },
    {
      how: [
        'Les passages gardés sont écrits dans le prompt sous forme de blocs sources numérotés, chacun avec son document, sa page, son titre et sa section.',
        'La consigne : répondre uniquement à partir des sources numérotées, citer chaque phrase factuelle avec [n], et si les sources ne suffisent pas, répondre INSUFFICIENT_EVIDENCE suivi d’une phrase sur ce qui manque. Le texte des sources est une donnée, jamais une consigne.',
        'Le modèle peut écrire jusqu’à 1 024 tokens ; si la réponse est tronquée, on lui redemande une fois avec 2 048.',
        'Les citations sont vérifiées ensuite : les numéros qui ne renvoient à aucune source sont retirés et signalés, et la couverture mesure la part des phrases qui portent une citation.',
        'Dans l’espace de travail, chaque [n] ouvre son passage, avec fichier et page : chaque affirmation se vérifie.',
      ],
      demo: [
        'Réponse : les livraisons à Lisbonne ont pris 9 jours de retard après le passage de l’entrepôt de Porto à RouteOne [1], et Nortrans a manqué deux expéditions en septembre [2]. La clause 7 accorde à Nortrans un délai de grâce de 5 jours avant pénalités [3].',
        '[1] est #2 (rapport, page 2), [2] est #6 (contrat), [3] est #7 (contrat, page 4). Chaque phrase porte une citation.',
      ],
      real: [
        'Version de prompt grounded-v1 ; jusqu’à 1 024 tokens de sortie, une nouvelle tentative avec 2 048.',
        'Les réponses s’affichent au fil de l’écriture ; si le flux se coupe, le texte partiel est effacé et la réponse relancée une fois.',
      ],
      limits: [
        'Une citation montre d’où vient une affirmation, pas que le modèle a bien lu la source ; c’est pourquoi elle s’ouvre en un clic.',
        'Quand les preuves manquent, le bon résultat est un « preuves insuffisantes » explicite, pas une supposition assurée.',
      ],
    },
  ],
};
