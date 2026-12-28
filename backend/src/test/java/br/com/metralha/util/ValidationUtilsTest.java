package br.com.metralha.util;

import br.com.metralha.exception.BusinessException;
import org.junit.jupiter.api.Test;

import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ValidationUtilsTest {

    @Test
    void validatesAndFormatsValidCpf() {
        assertThat(ValidationUtils.isValidCpf("52998224725")).isTrue();
        assertThat(ValidationUtils.isValidCpf("529.982.247-25")).isTrue();
        assertThat(ValidationUtils.validateAndFormatCpf("52998224725", true)).isEqualTo("529.982.247-25");
    }

    @Test
    void rejectsInvalidAndRepeatedDigitCpfs() {
        assertThat(ValidationUtils.isValidCpf("111.111.111-11")).isFalse();
        assertThat(ValidationUtils.isValidCpf("529.982.247-26")).isFalse();
        assertThat(ValidationUtils.isValidCpf("123456")).isFalse();

        assertThatThrownBy(() -> ValidationUtils.validateAndFormatCpf("111.111.111-11", true))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("CPF inválido");
    }

    @Test
    void validatesAndFormatsBrazilianPhoneNumbers() {
        assertThat(ValidationUtils.validateAndFormatPhone("65999998888", true))
                .isEqualTo("(65) 99999-8888");
        assertThat(ValidationUtils.validateAndFormatPhone("(65) 3322-4455", true))
                .isEqualTo("(65) 3322-4455");

        assertThatThrownBy(() -> ValidationUtils.validateAndFormatPhone("00999998888", true))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("DDD inválido");

        assertThatThrownBy(() -> ValidationUtils.validateAndFormatPhone("65899998888", true))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("começar com 9");
    }

    @Test
    void regexPatternsMatchExpectedFormats() {
        assertThat(Pattern.matches(ValidationUtils.FULL_NAME_REGEX, "Maria Clara da Silva")).isTrue();
        assertThat(Pattern.matches(ValidationUtils.FULL_NAME_REGEX, "João")).isFalse();
        assertThat(Pattern.matches(ValidationUtils.FULL_NAME_REGEX, "Maria 123")).isFalse();

        assertThat(Pattern.matches(ValidationUtils.EMAIL_REGEX, "aluno.med@ufmt.br")).isTrue();
        assertThat(Pattern.matches(ValidationUtils.EMAIL_REGEX, "aluno@ufmt")).isFalse();

        assertThat(Pattern.matches(ValidationUtils.PASSWORD_REGEX, "Aluno@2026")).isTrue();
        assertThat(Pattern.matches(ValidationUtils.PASSWORD_REGEX, "12345678")).isFalse();
        assertThat(Pattern.matches(ValidationUtils.PASSWORD_REGEX, "abcdefgh")).isFalse();
        assertThat(Pattern.matches(ValidationUtils.PASSWORD_REGEX, "Ab123")).isFalse();
    }
}
