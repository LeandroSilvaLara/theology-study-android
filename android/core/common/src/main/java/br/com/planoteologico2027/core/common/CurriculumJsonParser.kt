package br.com.planoteologico2027.core.common

import br.com.planoteologico2027.core.model.AcademicModelItem
import br.com.planoteologico2027.core.model.AcademicModelSection
import br.com.planoteologico2027.core.model.Assignment
import br.com.planoteologico2027.core.model.BookAcquisition
import br.com.planoteologico2027.core.model.BookIndexUnit
import br.com.planoteologico2027.core.model.CurriculumMetadata
import br.com.planoteologico2027.core.model.Devotional
import br.com.planoteologico2027.core.model.IndexVerificationCategory
import br.com.planoteologico2027.core.model.Lesson
import br.com.planoteologico2027.core.model.LessonStatus
import br.com.planoteologico2027.core.model.LessonType
import br.com.planoteologico2027.core.model.MethodSourceEntry
import br.com.planoteologico2027.core.model.ReadmeEntry
import br.com.planoteologico2027.core.model.ReadingStatus
import br.com.planoteologico2027.core.model.TheologicalBook
import br.com.planoteologico2027.core.model.WeeklyGridEntry
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.time.DayOfWeek
import java.time.LocalDate

data class ParsedCurriculum(
    val metadata: CurriculumMetadata,
    val lessons: List<Lesson>,
    val devotionals: List<Devotional>,
    val books: List<TheologicalBook>,
    val bookIndexes: List<BookIndexUnit>,
    val acquisitions: List<BookAcquisition>,
    val assignments: List<Assignment>,
    val weeklyGrid: List<WeeklyGridEntry>,
    val methodSources: List<MethodSourceEntry>,
    val modelSections: List<AcademicModelSection>,
    val readmeEntries: List<ReadmeEntry>
)

data class CurriculumIntegrityReport(
    val isValid: Boolean,
    val totalEncounters: Int,
    val regularLessons: Int,
    val reviewLessons: Int,
    val devotionals: Int,
    val books: Int,
    val bookIndexUnits: Int,
    val assignments: Int,
    val failures: List<String>
)

class CurriculumJsonParser(
    private val json: Json = Json { ignoreUnknownKeys = true }
) {
    companion object {
        const val CURRENT_SCHEMA_VERSION = 1
        private val EXCLUDED_PERSONAL_SHEETS = setOf("Biblioteca Kindle", "Livros físicos")
        private val REQUIRED_SHEETS = listOf(
            "Leia-me",
            "Grade semanal",
            "Aulas 2027",
            "Entregas",
            "Devocional 2027",
            "Matérias e livros",
            "Livros a adquirir",
            "Modelos",
            "Método e fontes",
            "Índices dos livros"
        )
    }

    fun parse(rawJson: String, importedAtEpochMillis: Long = System.currentTimeMillis()): ParsedCurriculum {
        val root = json.parseToJsonElement(rawJson).jsonObject
        val sourceFile = root["sourceFile"]?.asStringOrNull() ?: "planData.json"
        val sourceVersion = root["sourceWorkbookVersion"]?.asStringOrNull() ?: "desconhecida"
        val dataPolicy = root["dataPolicy"]?.asStringOrNull() ?: ""
        val sheets = root["sheets"]?.jsonObject
            ?: throw IllegalArgumentException("Arquivo de currículo inválido: objeto 'sheets' ausente.")

        EXCLUDED_PERSONAL_SHEETS.forEach { forbidden ->
            require(forbidden !in sheets) {
                "Violação de integridade: aba pessoal '$forbidden' não deve constar no currículo público."
            }
        }
        REQUIRED_SHEETS.forEach { required ->
            require(required in sheets) {
                "Arquivo de currículo incompleto: aba obrigatória '$required' ausente."
            }
        }

        val lessons = parseLessons(sheets.getValue("Aulas 2027").jsonArray)
        val devotionals = parseDevotionals(sheets.getValue("Devocional 2027").jsonArray)
        val books = parseBooks(sheets.getValue("Matérias e livros").jsonArray)
        val bookIndexes = parseBookIndexes(sheets.getValue("Índices dos livros").jsonArray)
        val acquisitions = parseAcquisitions(sheets.getValue("Livros a adquirir").jsonArray)
        val assignments = parseAssignments(sheets.getValue("Entregas").jsonArray)
        val weeklyGrid = parseWeeklyGrid(sheets.getValue("Grade semanal").jsonArray)
        val methodSources = parseMethodSources(sheets.getValue("Método e fontes").jsonArray)
        val modelSections = parseModelSections(sheets.getValue("Modelos").jsonArray)
        val readmeEntries = parseReadme(sheets.getValue("Leia-me").jsonArray)

        val parsed = ParsedCurriculum(
            metadata = CurriculumMetadata(
                sourceFile = sourceFile,
                sourceWorkbookVersion = sourceVersion,
                dataPolicy = dataPolicy,
                curriculumSchemaVersion = CURRENT_SCHEMA_VERSION,
                importedAtEpochMillis = importedAtEpochMillis
            ),
            lessons = lessons,
            devotionals = devotionals,
            books = books,
            bookIndexes = bookIndexes,
            acquisitions = acquisitions,
            assignments = assignments,
            weeklyGrid = weeklyGrid,
            methodSources = methodSources,
            modelSections = modelSections,
            readmeEntries = readmeEntries
        )

        val integrity = validateIntegrity(parsed)
        require(integrity.isValid) {
            "Falha na validação de integridade do currículo: ${integrity.failures.joinToString("; ")}"
        }
        return parsed
    }

    fun validateIntegrity(curriculum: ParsedCurriculum): CurriculumIntegrityReport {
        val failures = mutableListOf<String>()
        val regular = curriculum.lessons.count { it.type == LessonType.AULA }
        val reviews = curriculum.lessons.count { it.type == LessonType.REVISAO }

        if (curriculum.lessons.size != 261) {
            failures += "Esperados 261 encontros acadêmicos; encontrados ${curriculum.lessons.size}."
        }
        if (regular != 241 || reviews != 20) {
            failures += "Esperadas 241 aulas e 20 revisões; encontrados $regular aulas e $reviews revisões."
        }
        if (curriculum.devotionals.size != 365) {
            failures += "Esperados 365 devocionais; encontrados ${curriculum.devotionals.size}."
        }
        if (curriculum.books.size != 109) {
            failures += "Esperadas 109 referências bibliográficas; encontradas ${curriculum.books.size}."
        }
        if (curriculum.bookIndexes.size != 225) {
            failures += "Esperadas 225 unidades de índices; encontradas ${curriculum.bookIndexes.size}."
        }
        if (curriculum.assignments.size != 38) {
            failures += "Esperadas 38 entregas e avaliações; encontradas ${curriculum.assignments.size}."
        }

        val expectedWeekdays = buildList {
            var d = LocalDate.of(2027, 1, 1)
            val end = LocalDate.of(2027, 12, 31)
            while (!d.isAfter(end)) {
                if (d.dayOfWeek != DayOfWeek.SATURDAY && d.dayOfWeek != DayOfWeek.SUNDAY) {
                    add(d)
                }
                d = d.plusDays(1)
            }
        }
        val lessonDates = curriculum.lessons.map { it.date }
        if (lessonDates != expectedWeekdays) {
            failures += "As datas das aulas não correspondem a todos os 261 dias úteis de 2027."
        }

        val firstDev = curriculum.devotionals.firstOrNull()?.date
        val lastDev = curriculum.devotionals.lastOrNull()?.date
        if (firstDev != LocalDate.of(2027, 1, 1) || lastDev != LocalDate.of(2027, 12, 31)) {
            failures += "Intervalo devocional inesperado: $firstDev até $lastDev."
        }

        return CurriculumIntegrityReport(
            isValid = failures.isEmpty(),
            totalEncounters = curriculum.lessons.size,
            regularLessons = regular,
            reviewLessons = reviews,
            devotionals = curriculum.devotionals.size,
            books = curriculum.books.size,
            bookIndexUnits = curriculum.bookIndexes.size,
            assignments = curriculum.assignments.size,
            failures = failures
        )
    }

    private fun parseLessons(rows: JsonArray): List<Lesson> {
        val objects = toRowMaps(rows)
        val result = mutableListOf<Lesson>()
        for (row in objects) {
            val date = row["Data"]?.asLocalDateOrNull() ?: continue
            val seq = result.size + 1
            result += Lesson(
                id = "lesson-$date-$seq",
                sequenceNumber = seq,
                date = date,
                weekdayLabel = row["Dia"]?.asStringOrNull().orEmpty(),
                trimester = row["Trimestre"]?.asStringOrNull().orEmpty(),
                schedule = row["Horário"]?.asStringOrNull().orEmpty(),
                discipline = row["Matéria"]?.asStringOrNull().orEmpty(),
                type = LessonType.fromRaw(row["Tipo"]?.asStringOrNull()),
                lessonNumber = row["Aula nº"]?.asIntOrNull(),
                topic = row["Tópico"]?.asStringOrNull().orEmpty(),
                baseScripture = row["Texto bíblico-base"]?.asStringOrNull().orEmpty(),
                guidingQuestion = row["Pergunta-guia"]?.asStringOrNull().orEmpty(),
                preparatoryReading = row["Leitura preparatória (livros que você tem)"]?.asStringOrNull().orEmpty(),
                activity = row["Atividade"]?.asStringOrNull().orEmpty(),
                script90Min = row["Roteiro da aula (90 min)"]?.asStringOrNull().orEmpty(),
                learningEvidence = row["Evidência de aprendizagem"]?.asStringOrNull().orEmpty(),
                prescribedReading = row["Leitura prescrita (índice / seção)"]?.asStringOrNull().orEmpty(),
                trainingExercise = row["Exercício de treinamento baseado na leitura"]?.asStringOrNull().orEmpty(),
                indexSourceAndNotes = row["Fonte do índice / observação de edição"]?.asStringOrNull().orEmpty(),
                defaultStatus = LessonStatus.fromCode(row["Feito?"]?.asStringOrNull()),
                defaultReadingStatus = ReadingStatus.fromCode(row["Status da leitura"]?.asStringOrNull()),
                defaultNotes = row["Notas"]?.asStringOrNull()
            )
        }
        return result
    }

    private fun parseDevotionals(rows: JsonArray): List<Devotional> {
        val objects = toRowMaps(rows)
        val result = mutableListOf<Devotional>()
        for (row in objects) {
            val date = row["Data"]?.asLocalDateOrNull() ?: continue
            val seq = result.size + 1
            result += Devotional(
                id = "devotional-$date-$seq",
                dayOfYear = seq,
                date = date,
                weekdayLabel = row["Dia"]?.asStringOrNull().orEmpty(),
                monthlyThemeBlock = row["Bloco do mês"]?.asStringOrNull().orEmpty(),
                annualBibleReading = row["Leitura bíblica anual (ordem canônica)"]?.asStringOrNull().orEmpty(),
                devotionalReading = row["Leitura devocional"]?.asStringOrNull().orEmpty(),
                meditationAndPrayerGuide = row["Para meditar e orar"]?.asStringOrNull().orEmpty()
            )
        }
        return result
    }

    private fun parseBooks(rows: JsonArray): List<TheologicalBook> {
        val objects = toRowMaps(rows)
        return objects.mapIndexed { index, row ->
            TheologicalBook(
                id = "book-${index + 1}",
                discipline = row["Matéria"]?.asStringOrNull().orEmpty(),
                readingOrder = row["Ordem"]?.asIntOrNull() ?: (index + 1),
                title = row["Livro"]?.asStringOrNull().orEmpty(),
                authors = row["Autor(es)"]?.asStringOrNull().orEmpty(),
                ownershipLocation = row["Onde está"]?.asStringOrNull().orEmpty(),
                planUsage = row["Uso no plano"]?.asStringOrNull().orEmpty(),
                studyLevel = row["Nível / etapa"]?.asStringOrNull().orEmpty(),
                curriculumRole = row["Função no percurso"]?.asStringOrNull().orEmpty(),
                publisher = row["Editora (edição localizada)"]?.asStringOrNull().orEmpty(),
                confirmationSource = row["Fonte de confirmação / observação"]?.asStringOrNull().orEmpty()
            )
        }
    }

    private fun parseBookIndexes(rows: JsonArray): List<BookIndexUnit> {
        var headers: List<String> = emptyList()
        val result = mutableListOf<BookIndexUnit>()
        for (element in rows) {
            val row = element.jsonArray
            val col0 = row.getOrNull(0)?.asStringOrNull()
            val col1 = row.getOrNull(1)?.asStringOrNull()
            if (col0 == "Disciplina" && col1 == "Livro / autor") {
                headers = row.map { it.asStringOrNull()?.trim().orEmpty() }
                continue
            }
            if (headers.isEmpty()) continue
            if (row.all { it is JsonNull || it.asStringOrNull().isNullOrBlank() }) continue

            val map = buildMap<String, JsonElement> {
                headers.forEachIndexed { idx, header ->
                    if (header.isNotEmpty() && idx < row.size) {
                        put(header, row[idx])
                    }
                }
            }
            val discipline = map["Disciplina"]?.asStringOrNull()
            val bookAuthor = map["Livro / autor"]?.asStringOrNull()
            if (discipline.isNullOrBlank() || bookAuthor.isNullOrBlank()) continue

            val rawStatus = map["Status do índice"]?.asStringOrNull().orEmpty()
            result += BookIndexUnit(
                id = "index-${result.size + 1}",
                discipline = discipline,
                bookAndAuthor = bookAuthor,
                unit = map["Unidade"]?.asStringOrNull().orEmpty(),
                contentTitle = map["Título ou conteúdo da unidade"]?.asStringOrNull().orEmpty(),
                initialPage = map["Página inicial*"]?.asStringOrNull(),
                rawStatus = rawStatus,
                verificationCategory = IndexVerificationCategory.classify(rawStatus),
                editionObservation = map["Edição / observação"]?.asStringOrNull().orEmpty(),
                publicSource = map["Fonte pública"]?.asStringOrNull()
            )
        }
        return result
    }

    private fun parseAcquisitions(rows: JsonArray): List<BookAcquisition> {
        val objects = toRowMaps(rows)
        return objects.filter { !it["Livro"]?.asStringOrNull().isNullOrBlank() }
            .mapIndexed { index, row ->
                BookAcquisition(
                    id = "acquisition-${index + 1}",
                    priority = row["Prioridade"]?.asStringOrNull().orEmpty(),
                    title = row["Livro"]?.asStringOrNull().orEmpty(),
                    authors = row["Autor(es)"]?.asStringOrNull().orEmpty(),
                    publisher = row["Editora"]?.asStringOrNull().orEmpty(),
                    minObservedPriceBrl = row["Preço mínimo visto (R$)"]?.asDoubleOrNull(),
                    maxCatalogPriceBrl = row["Preço de catálogo ou máximo (R$)"]?.asDoubleOrNull(),
                    observedRangeText = row["Faixa observada"]?.asStringOrNull().orEmpty(),
                    whenToUse = row["Quando usar"]?.asStringOrNull().orEmpty(),
                    academicPurpose = row["Por que indicado"]?.asStringOrNull().orEmpty(),
                    consultedRetailers = row["Onde foi consultado"]?.asStringOrNull().orEmpty(),
                    historicalVerificationNote = row["Verificação"]?.asStringOrNull().orEmpty()
                )
            }
    }

    private fun parseAssignments(rows: JsonArray): List<Assignment> {
        val objects = toRowMaps(rows)
        val result = mutableListOf<Assignment>()
        for (row in objects) {
            val date = row["Data"]?.asLocalDateOrNull() ?: continue
            val seq = result.size + 1
            result += Assignment(
                id = "assignment-$date-$seq",
                sequenceNumber = seq,
                date = date,
                discipline = row["Matéria"]?.asStringOrNull().orEmpty(),
                description = row["Entrega ou avaliação"]?.asStringOrNull().orEmpty(),
                criteria = row["Critério"]?.asStringOrNull().orEmpty(),
                associatedModel = row["Modelo (aba Modelos)"]?.asStringOrNull().orEmpty()
            )
        }
        return result
    }

    private fun parseWeeklyGrid(rows: JsonArray): List<WeeklyGridEntry> {
        val objects = toRowMaps(rows)
        return objects.filter { row ->
            val day = row["Dia"]?.asStringOrNull().orEmpty()
            val discipline = row["Matéria"]?.asStringOrNull().orEmpty()
            day.isNotBlank() && day != "Total" && discipline.isNotBlank()
        }.mapIndexed { index, row ->
            WeeklyGridEntry(
                id = "grid-${index + 1}",
                dayOfWeek = row["Dia"]?.asStringOrNull().orEmpty(),
                schedule = row["Horário"]?.asStringOrNull().orEmpty(),
                discipline = row["Matéria"]?.asStringOrNull().orEmpty(),
                period = row["Período"]?.asStringOrNull().orEmpty(),
                annualLessonsCount = row["Aulas no ano"]?.asIntOrNull() ?: 0,
                annualHours = row["Horas no ano"]?.asDoubleOrNull() ?: 0.0
            )
        }
    }

    private fun parseMethodSources(rows: JsonArray): List<MethodSourceEntry> {
        val objects = toRowMaps(rows)
        return objects.filter { !it["Bloco"]?.asStringOrNull().isNullOrBlank() }
            .mapIndexed { index, row ->
                MethodSourceEntry(
                    id = "method-${index + 1}",
                    block = row["Bloco"]?.asStringOrNull().orEmpty(),
                    principleOrSequence = row["Princípio ou sequência"]?.asStringOrNull().orEmpty(),
                    applicationInPlan = row["Aplicação no plano 2027"]?.asStringOrNull().orEmpty(),
                    sourceUrl = row["Fonte / URL"]?.asStringOrNull().orEmpty()
                )
            }
    }

    private fun parseModelSections(rows: JsonArray): List<AcademicModelSection> {
        val sections = mutableListOf<AcademicModelSection>()
        var currentTitle: String? = null
        var currentItems = mutableListOf<AcademicModelItem>()
        val sectionRegex = Regex("^\\d+\\.")

        fun flushCurrent() {
            val title = currentTitle ?: return
            sections += AcademicModelSection(
                id = "model-${sections.size + 1}",
                title = title,
                items = currentItems.toList()
            )
            currentTitle = null
            currentItems = mutableListOf()
        }

        for (element in rows) {
            val row = element.jsonArray
            val label = row.getOrNull(1)?.asStringOrNull()?.trim().orEmpty()
            val description = row.getOrNull(2)?.asStringOrNull()?.trim()
            val weight = row.getOrNull(3)?.asStringOrNull()?.trim()
            if (label.isEmpty()) continue
            if (sectionRegex.containsMatchIn(label)) {
                flushCurrent()
                currentTitle = label
            } else if (currentTitle != null &&
                label != "Modelos de trabalho" &&
                !label.startsWith("Fichas e rubrica")
            ) {
                currentItems += AcademicModelItem(
                    label = label,
                    description = description,
                    weight = weight
                )
            }
        }
        flushCurrent()
        return sections
    }

    private fun parseReadme(rows: JsonArray): List<ReadmeEntry> {
        val result = mutableListOf<ReadmeEntry>()
        for (element in rows) {
            val row = element.jsonArray
            val topic = row.getOrNull(1)?.asStringOrNull()?.trim().orEmpty()
            val content = row.getOrNull(2)?.asStringOrNull()?.trim().orEmpty()
            if (topic.isNotEmpty() && content.isNotEmpty()) {
                result += ReadmeEntry(
                    id = "readme-${result.size + 1}",
                    topic = topic,
                    content = content
                )
            }
        }
        return result
    }

    private fun toRowMaps(rows: JsonArray): List<Map<String, JsonElement>> {
        if (rows.isEmpty()) return emptyList()
        val headers = rows[0].jsonArray.map { it.asStringOrNull()?.trim().orEmpty() }
        return rows.drop(1).mapNotNull { rowEl ->
            val row = rowEl.jsonArray
            val hasContent = row.any { it !is JsonNull && !it.asStringOrNull().isNullOrBlank() }
            if (!hasContent) return@mapNotNull null
            buildMap {
                headers.forEachIndexed { idx, header ->
                    if (header.isNotEmpty() && idx < row.size) {
                        put(header, row[idx])
                    }
                }
            }
        }
    }

    private fun JsonElement.asStringOrNull(): String? {
        if (this is JsonNull) return null
        val primitive = this as? JsonPrimitive ?: return null
        val content = primitive.content
        return content.takeIf { it.isNotEmpty() }
    }

    private fun JsonElement.asDoubleOrNull(): Double? {
        if (this is JsonNull) return null
        return (this as? JsonPrimitive)?.doubleOrNull
    }

    private fun JsonElement.asIntOrNull(): Int? {
        if (this is JsonNull) return null
        val p = this as? JsonPrimitive ?: return null
        return p.intOrNull ?: p.doubleOrNull?.toInt()
    }

    private fun JsonElement.asLocalDateOrNull(): LocalDate? {
        if (this is JsonNull) return null
        val p = this as? JsonPrimitive ?: return null
        val num = p.doubleOrNull
        if (num != null && !p.isString) {
            return ExcelDateConverter.parseFlexible(num)
        }
        return ExcelDateConverter.parseFlexible(p.content)
    }
}
