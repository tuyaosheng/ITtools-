package com.ittools.classroom.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Shared answer comparison for classroom feedback and network access. */
public final class SurveyAnswerGrade {
    private SurveyAnswerGrade() {
    }

    public static Boolean judgeAnswer(Map<String, Object> item, Object studentAnswer) {
        String expected = item.get("answer") == null ? "" : String.valueOf(item.get("answer")).trim();
        if (expected.isEmpty() || studentAnswer == null) return null;
        String qtype = String.valueOf(item.get("qtype"));
        if ("JUDGE".equals(qtype) || "SINGLE".equals(qtype) || "MATCH".equals(qtype)) {
            return expected.equalsIgnoreCase(String.valueOf(studentAnswer).trim());
        }
        if ("MULTI".equals(qtype)) {
            List<String> picks = new ArrayList<>();
            if (studentAnswer instanceof List) {
                for (Object x : (List<?>) studentAnswer) {
                    String s = x == null ? "" : String.valueOf(x).trim().toUpperCase();
                    if (!s.isEmpty() && !picks.contains(s)) picks.add(s);
                }
            } else {
                String s = String.valueOf(studentAnswer).trim().toUpperCase();
                for (int i = 0; i < s.length(); i++) {
                    char c = s.charAt(i);
                    if (c >= 'A' && c <= 'Z') {
                        String ch = String.valueOf(c);
                        if (!picks.contains(ch)) picks.add(ch);
                    }
                }
            }
            java.util.Collections.sort(picks);
            return expected.equalsIgnoreCase(String.join("", picks));
        }
        String actual = String.valueOf(studentAnswer).trim();
        if (actual.isEmpty()) return false;
        boolean numeric = Boolean.TRUE.equals(item.get("numeric"));
        for (String alt : expected.split("\\|")) {
            String cand = alt.trim();
            if (cand.isEmpty()) continue;
            if (numeric) {
                try {
                    if (new java.math.BigDecimal(actual).compareTo(new java.math.BigDecimal(cand)) == 0) return true;
                } catch (NumberFormatException ignored) { /* 按文本继续比较 */ }
            }
            if (actual.equalsIgnoreCase(cand)) return true;
        }
        return false;
    }

}
