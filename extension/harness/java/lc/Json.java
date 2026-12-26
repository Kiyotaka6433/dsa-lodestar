package lc;

import java.lang.reflect.*;
import java.util.*;

/** Minimal JSON reader/writer plus conversion to the parameter types LeetCode uses. */
public final class Json {
    private final String s;
    private int i;
    private Json(String s) { this.s = s; }

    public static Object parse(String s) {
        Json p = new Json(s);
        Object v = p.value();
        p.ws();
        if (p.i != s.length()) throw new IllegalArgumentException("Unexpected text in test input: " + s.substring(p.i));
        return v;
    }
    private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
    private Object value() {
        ws();
        if (i >= s.length()) throw new IllegalArgumentException("Empty test input line");
        char c = s.charAt(i);
        if (c == '[') {
            i++; List<Object> out = new ArrayList<>(); ws();
            if (s.charAt(i) == ']') { i++; return out; }
            while (true) { out.add(value()); ws(); char d = s.charAt(i++); if (d == ']') return out; if (d != ',') throw new IllegalArgumentException("Expected , or ] in: " + s); }
        }
        if (c == '"') {
            i++; StringBuilder b = new StringBuilder();
            while (s.charAt(i) != '"') {
                char d = s.charAt(i++);
                if (d != '\\') { b.append(d); continue; }
                char e = s.charAt(i++);
                switch (e) {
                    case 'n' -> b.append('\n'); case 't' -> b.append('\t'); case 'r' -> b.append('\r'); case 'b' -> b.append('\b'); case 'f' -> b.append('\f');
                    case 'u' -> { b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
                    default -> b.append(e);
                }
            }
            i++; return b.toString();
        }
        int j = i;
        while (i < s.length() && ",] \t\r\n".indexOf(s.charAt(i)) < 0) i++;
        String t = s.substring(j, i);
        return switch (t) {
            case "true" -> true; case "false" -> false; case "null" -> null;
            default -> t.matches("-?\\d+") ? (Object) Long.parseLong(t) : (Object) Double.parseDouble(t);
        };
    }

    public static Object convert(Object v, Type type) {
        if (type instanceof ParameterizedType p) {
            List<Object> out = new ArrayList<>();
            for (Object x : (List<?>) v) out.add(convert(x, p.getActualTypeArguments()[0]));
            return out;
        }
        Class<?> c = (Class<?>) type;
        if (c == int.class || c == Integer.class) return v == null ? null : (Object) ((Number) v).intValue();
        if (c == long.class || c == Long.class) return v == null ? null : (Object) ((Number) v).longValue();
        if (c == double.class || c == Double.class) return v == null ? null : (Object) ((Number) v).doubleValue();
        if (c == char.class || c == Character.class) return ((String) v).charAt(0);
        if (c == ListNode.class) {
            ListNode head = new ListNode(0), t = head;
            for (Object x : (List<?>) v) { t.next = new ListNode(((Number) x).intValue()); t = t.next; }
            return head.next;
        }
        if (c == TreeNode.class) return tree((List<?>) v);
        if (c.isArray()) {
            List<?> l = (List<?>) v;
            Object arr = Array.newInstance(c.getComponentType(), l.size());
            for (int k = 0; k < l.size(); k++) Array.set(arr, k, convert(l.get(k), c.getComponentType()));
            return arr;
        }
        return v;
    }
    private static TreeNode tree(List<?> l) {
        if (l.isEmpty() || l.get(0) == null) return null;
        TreeNode root = new TreeNode(((Number) l.get(0)).intValue());
        Deque<TreeNode> q = new ArrayDeque<>(List.of(root));
        for (int k = 1; k < l.size(); ) {
            TreeNode n = q.poll();
            if (l.get(k) != null) { n.left = new TreeNode(((Number) l.get(k)).intValue()); q.add(n.left); }
            k++;
            if (k < l.size() && l.get(k) != null) { n.right = new TreeNode(((Number) l.get(k)).intValue()); q.add(n.right); }
            k++;
        }
        return root;
    }

    public static String write(Object v) {
        if (v == null) return "null";
        if (v instanceof String || v instanceof Character) {
            StringBuilder b = new StringBuilder("\"");
            for (char c : v.toString().toCharArray()) {
                if (c == '"' || c == '\\') b.append('\\').append(c);
                else if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
                else b.append(c);
            }
            return b.append('"').toString();
        }
        if (v instanceof ListNode n) {
            List<Object> out = new ArrayList<>();
            for (; n != null; n = n.next) { if (out.size() > 100_000) throw new IllegalStateException("Returned list has a cycle"); out.add(n.val); }
            return write(out);
        }
        if (v instanceof TreeNode r) {
            List<Object> out = new ArrayList<>(); LinkedList<TreeNode> q = new LinkedList<>(); q.add(r);
            while (!q.isEmpty()) { TreeNode n = q.poll(); if (n == null) { out.add(null); continue; } out.add(n.val); q.add(n.left); q.add(n.right); }
            while (out.get(out.size() - 1) == null) out.remove(out.size() - 1);
            return write(out);
        }
        if (v.getClass().isArray()) {
            StringJoiner j = new StringJoiner(",", "[", "]");
            for (int k = 0; k < Array.getLength(v); k++) j.add(write(Array.get(v, k)));
            return j.toString();
        }
        if (v instanceof Iterable<?> it) { StringJoiner j = new StringJoiner(",", "[", "]"); for (Object x : it) j.add(write(x)); return j.toString(); }
        return v.toString();
    }
}
