package lc;

import java.lang.reflect.*;
import java.nio.file.*;
import java.util.*;

/** usage: lc.Runner class method|@design outParam casesFile */
public final class Runner {
    public static void main(String[] a) throws Exception {
        List<List<String>> cases = new ArrayList<>();
        for (String line : Files.readAllLines(Path.of(a[3]))) {
            if (line.equals("#CASE")) cases.add(new ArrayList<>()); else cases.get(cases.size() - 1).add(line);
        }
        Class<?> cls = Class.forName(a[0]);
        // Deep recursion is common in DFS solutions, so run on a thread with a large stack.
        Thread t = new Thread(null, () -> { for (int k = 0; k < cases.size(); k++) one(cls, a[1], Integer.parseInt(a[2]), cases.get(k), k); }, "main-solution", 512L << 20);
        t.start(); t.join();
    }
    private static void one(Class<?> cls, String method, int outParam, List<String> lines, int k) {
        String out = "null", err = null; long t0 = System.nanoTime();
        try {
            if (method.equals("@design")) out = design(cls, lines);
            else {
                Method m = find(cls, method, lines.size());
                Object[] args = args(m.getGenericParameterTypes(), lines.stream().map(Json::parse).toList());
                t0 = System.nanoTime();
                Object r = m.invoke(instance(cls), args);
                out = Json.write(outParam >= 0 ? args[outParam] : r);
            }
        } catch (InvocationTargetException e) { err = trace(e.getCause()); }
        catch (Throwable e) { err = trace(e); }
        double ms = (System.nanoTime() - t0) / 1e6;
        System.out.flush();
        System.out.println("\n@@CASE " + k + " " + String.format(Locale.ROOT, "%.3f", ms) + " " + (err == null ? "OK " + out : "ERR " + Json.write(err)));
    }
    private static String design(Class<?> cls, List<String> lines) throws Exception {
        List<?> ops = (List<?>) Json.parse(lines.get(0)), params = (List<?>) Json.parse(lines.get(1));
        List<String> out = new ArrayList<>(); Object obj = null;
        for (int j = 0; j < ops.size(); j++) {
            List<?> p = (List<?>) params.get(j);
            if (j == 0) {
                Constructor<?> c = Arrays.stream(cls.getDeclaredConstructors()).filter(x -> x.getParameterCount() == p.size()).findFirst().orElseThrow();
                c.setAccessible(true); obj = c.newInstance(args(c.getGenericParameterTypes(), p)); out.add("null");
            } else { Method m = find(cls, (String) ops.get(j), p.size()); out.add(Json.write(m.invoke(obj, args(m.getGenericParameterTypes(), p)))); }
        }
        return "[" + String.join(",", out) + "]";
    }
    private static Object[] args(Type[] types, List<?> v) { Object[] r = new Object[types.length]; for (int j = 0; j < r.length; j++) r[j] = Json.convert(v.get(j), types[j]); return r; }
    private static Object instance(Class<?> c) throws Exception { Constructor<?> k = c.getDeclaredConstructor(); k.setAccessible(true); return k.newInstance(); }
    private static Method find(Class<?> c, String name, int n) {
        for (Method m : c.getDeclaredMethods()) if (m.getName().equals(name) && m.getParameterCount() == n) { m.setAccessible(true); return m; }
        throw new IllegalArgumentException("No method " + name + " with " + n + " parameter(s). Check the number of input lines in tests.txt.");
    }
    private static String trace(Throwable e) {
        StringBuilder b = new StringBuilder(e.toString());
        for (StackTraceElement x : e.getStackTrace()) { if (x.getClassName().startsWith("lc.") || x.getClassName().startsWith("java.lang.reflect") || x.getClassName().startsWith("jdk.")) continue; b.append("\n    at ").append(x); if (b.length() > 900) break; }
        return b.toString();
    }
}
