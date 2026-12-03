package br.com.planoteologico2027.core.common

import br.com.planoteologico2027.core.model.AcademicYearPhase
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.roundToLong

object ExcelDateConverter {
    private val EXCEL_ORIGIN: LocalDate = LocalDate.of(1899, 12, 30)
    private val PT_BR: Locale = Locale("pt", "BR")
    private val BR_DATE_FORMATTER: DateTimeFormatter = DateTimeFormatter.ofPattern("dd/MM/yyyy", PT_BR)
    private val BR_DAY_MONTH_FORMATTER: DateTimeFormatter = DateTimeFormatter.ofPattern("dd 'de' MMMM", PT_BR)
    private val BR_FULL_DATE_FORMATTER: DateTimeFormatter = DateTimeFormatter.ofPattern("EEEE, dd 'de' MMMM 'de' yyyy", PT_BR)
    private val ISO_REGEX = Regex("^(\\d{4})-(\\d{2})-(\\d{2})")
    private val BR_REGEX = Regex("^(\\d{2})/(\\d{2})/(\\d{4})$")

    val ACADEMIC_YEAR_START: LocalDate = LocalDate.of(2027, 1, 1)
    val ACADEMIC_YEAR_END: LocalDate = LocalDate.of(2027, 12, 31)

    fun fromExcelSerial(serial: Double): LocalDate {
        require(serial.isFinite()) { "Valor serial de data inválido: $serial" }
        return EXCEL_ORIGIN.plusDays(serial.roundToLong())
    }

    fun parseFlexible(raw: Any?): LocalDate? {
        return when (raw) {
            null -> null
            is Number -> {
                val doubleValue = raw.toDouble()
                if (doubleValue.isFinite() && doubleValue > 1.0) fromExcelSerial(doubleValue) else null
            }
            is String -> {
                val trimmed = raw.trim()
                if (trimmed.isEmpty()) return null
                trimmed.toDoubleOrNull()?.let { numeric ->
                    if (numeric > 1.0 && !trimmed.contains("-") && !trimmed.contains("/")) {
                        return fromExcelSerial(numeric)
                    }
                }
                ISO_REGEX.find(trimmed)?.let { match ->
                    return runCatching {
                        LocalDate.of(
                            match.groupValues[1].toInt(),
                            match.groupValues[2].toInt(),
                            match.groupValues[3].toInt()
                        )
                    }.getOrNull()
                }
                BR_REGEX.find(trimmed)?.let { match ->
                    return runCatching {
                        LocalDate.of(
                            match.groupValues[3].toInt(),
                            match.groupValues[2].toInt(),
                            match.groupValues[1].toInt()
                        )
                    }.getOrNull()
                }
                null
            }
            else -> null
        }
    }

    fun formatBrDate(date: LocalDate): String = date.format(BR_DATE_FORMATTER)

    fun formatDayMonth(date: LocalDate): String = date.format(BR_DAY_MONTH_FORMATTER)

    fun formatFullDate(date: LocalDate): String {
        val formatted = date.format(BR_FULL_DATE_FORMATTER)
        return formatted.replaceFirstChar { it.titlecase(PT_BR) }
    }

    fun monthNamePtBr(month: Int): String = when (month) {
        1 -> "Janeiro"
        2 -> "Fevereiro"
        3 -> "Março"
        4 -> "Abril"
        5 -> "Maio"
        6 -> "Junho"
        7 -> "Julho"
        8 -> "Agosto"
        9 -> "Setembro"
        10 -> "Outubro"
        11 -> "Novembro"
        12 -> "Dezembro"
        else -> ""
    }

    fun monthShortPtBr(month: Int): String = when (month) {
        1 -> "Jan"
        2 -> "Fev"
        3 -> "Mar"
        4 -> "Abr"
        5 -> "Mai"
        6 -> "Jun"
        7 -> "Jul"
        8 -> "Ago"
        9 -> "Set"
        10 -> "Out"
        11 -> "Nov"
        12 -> "Dez"
        else -> ""
    }

    fun academicPhase(today: LocalDate): AcademicYearPhase = when {
        today.isBefore(ACADEMIC_YEAR_START) -> AcademicYearPhase.BEFORE_2027
        today.isAfter(ACADEMIC_YEAR_END) -> AcademicYearPhase.AFTER_2027
        else -> AcademicYearPhase.IN_2027
    }

    fun contextualGreeting(time: LocalTime): String = when (time.hour) {
        in 5..11 -> "Bom dia"
        in 12..17 -> "Boa tarde"
        else -> "Boa noite"
    }
}
