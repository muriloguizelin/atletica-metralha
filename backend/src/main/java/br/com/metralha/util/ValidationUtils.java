package br.com.metralha.util;

import br.com.metralha.exception.BusinessException;
import org.springframework.http.HttpStatus;

import java.util.regex.Pattern;

public final class ValidationUtils {

    public static final String FULL_NAME_REGEX = "^[\\p{L}]+(?:\\s+[\\p{L}'-]+)+$";
    public static final String EMAIL_REGEX = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$";
    public static final String PASSWORD_REGEX = "^(?=.*[A-Za-z])(?=.*\\d).{8,100}$";
    public static final String CPF_REGEX = "^(\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}|\\d{11})$";
    public static final String PHONE_REGEX = "^(\\(\\d{2}\\)\\s?9?\\d{4}-\\d{4}|\\d{10,11})$";
    public static final String RG_REGEX = "^[A-Za-z0-9.\\-/\\s]{5,20}$";
    public static final String RA_REGEX = "^[A-Za-z0-9.\\-/]{4,30}$";

    private static final Pattern CPF_REPEATED = Pattern.compile("^(\\d)\\1{10}$");

    private ValidationUtils() {
    }

    public static boolean isValidCpf(String rawCpf) {
        if (rawCpf == null || rawCpf.isBlank()) {
            return false;
        }
        String digits = rawCpf.replaceAll("\\D", "");
        if (digits.length() != 11 || CPF_REPEATED.matcher(digits).matches()) {
            return false;
        }

        int sum1 = 0;
        for (int i = 0; i < 9; i++) {
            sum1 += (digits.charAt(i) - '0') * (10 - i);
        }
        int check1 = (sum1 * 10) % 11;
        if (check1 == 10) check1 = 0;
        if (check1 != (digits.charAt(9) - '0')) {
            return false;
        }

        int sum2 = 0;
        for (int i = 0; i < 10; i++) {
            sum2 += (digits.charAt(i) - '0') * (11 - i);
        }
        int check2 = (sum2 * 10) % 11;
        if (check2 == 10) check2 = 0;
        return check2 == (digits.charAt(10) - '0');
    }

    public static String validateAndFormatCpf(String rawCpf, boolean required) {
        if (rawCpf == null || rawCpf.isBlank()) {
            if (required) {
                throw new BusinessException("Informe um CPF válido.", HttpStatus.BAD_REQUEST);
            }
            return null;
        }
        if (!isValidCpf(rawCpf)) {
            throw new BusinessException("CPF inválido. Verifique os dígitos informados.", HttpStatus.BAD_REQUEST);
        }
        String d = rawCpf.replaceAll("\\D", "");
        return d.substring(0, 3) + "." + d.substring(3, 6) + "." + d.substring(6, 9) + "-" + d.substring(9, 11);
    }

    public static String validateAndFormatPhone(String rawPhone, boolean required) {
        if (rawPhone == null || rawPhone.isBlank()) {
            if (required) {
                throw new BusinessException("Informe seu WhatsApp com DDD.", HttpStatus.BAD_REQUEST);
            }
            return null;
        }
        String d = rawPhone.replaceAll("\\D", "");
        if (d.length() != 10 && d.length() != 11) {
            throw new BusinessException("WhatsApp inválido. Informe DDD + número (10 ou 11 dígitos).", HttpStatus.BAD_REQUEST);
        }
        int ddd = Integer.parseInt(d.substring(0, 2));
        if (ddd < 11 || ddd > 99) {
            throw new BusinessException("DDD inválido no número de WhatsApp.", HttpStatus.BAD_REQUEST);
        }
        if (d.length() == 11 && d.charAt(2) != '9') {
            throw new BusinessException("Celular com 11 dígitos deve começar com 9 após o DDD.", HttpStatus.BAD_REQUEST);
        }
        if (d.length() == 11) {
            return "(" + d.substring(0, 2) + ") " + d.substring(2, 7) + "-" + d.substring(7);
        }
        return "(" + d.substring(0, 2) + ") " + d.substring(2, 6) + "-" + d.substring(6);
    }
}
