// LeetCode helpers and local runner for C++20/23.
#pragma once
#include <bits/stdc++.h>

struct ListNode {
    int val; ListNode* next;
    ListNode(int x = 0, ListNode* n = nullptr) : val(x), next(n) {}
};
struct TreeNode {
    int val; TreeNode *left, *right;
    TreeNode(int x = 0, TreeNode* l = nullptr, TreeNode* r = nullptr) : val(x), left(l), right(r) {}
};

namespace lc {
struct Reader {
    const std::string& s; size_t i = 0;
    explicit Reader(const std::string& t) : s(t) {}
    void ws() { while (i < s.size() && isspace((unsigned char)s[i])) ++i; }
    bool eat(char c) { ws(); if (i < s.size() && s[i] == c) { ++i; return true; } return false; }
    void need(char c) { if (!eat(c)) throw std::runtime_error(std::string("Expected '") + c + "' in test input: " + s); }
    std::string word() { ws(); size_t j = i; while (i < s.size() && !strchr(",] \t\r\n", s[i])) ++i; return s.substr(j, i - j); }
    std::string str() {
        need('"'); std::string o;
        while (i < s.size() && s[i] != '"') {
            char c = s[i++];
            if (c == '\\') { c = s[i++]; if (c == 'n') c = '\n'; else if (c == 't') c = '\t'; else if (c == 'u') { c = (char)std::stoi(s.substr(i, 4), nullptr, 16); i += 4; } }
            o += c;
        }
        need('"'); return o;
    }
};
inline std::vector<std::optional<int>> nullable(Reader& r) {
    std::vector<std::optional<int>> v; r.need('[');
    if (r.eat(']')) return v;
    do { auto w = r.word(); if (w == "null") v.push_back(std::nullopt); else v.push_back(std::stoi(w)); } while (r.eat(','));
    r.need(']'); return v;
}
inline void read(Reader& r, int& v) { v = std::stoi(r.word()); }
inline void read(Reader& r, long long& v) { v = std::stoll(r.word()); }
inline void read(Reader& r, unsigned& v) { v = (unsigned)std::stoul(r.word()); }
inline void read(Reader& r, double& v) { v = std::stod(r.word()); }
inline void read(Reader& r, bool& v) { v = r.word() == "true"; }
inline void read(Reader& r, char& v) { v = r.str().at(0); }
inline void read(Reader& r, std::string& v) { v = r.str(); }
inline void read(Reader& r, ListNode*& v) { ListNode h, *t = &h; for (auto x : nullable(r)) t = t->next = new ListNode(*x); v = h.next; }
inline void read(Reader& r, TreeNode*& v) {
    auto a = nullable(r); v = nullptr; if (a.empty() || !a[0]) return;
    v = new TreeNode(*a[0]); std::queue<TreeNode*> q; q.push(v);
    for (size_t k = 1; k < a.size();) {
        auto n = q.front(); q.pop();
        if (a[k]) q.push(n->left = new TreeNode(*a[k]));
        ++k;
        if (k < a.size() && a[k]) q.push(n->right = new TreeNode(*a[k]));
        ++k;
    }
}
template <class T> void read(Reader& r, std::vector<T>& v) {
    r.need('['); v.clear(); if (r.eat(']')) return;
    do { T x{}; read(r, x); v.push_back(std::move(x)); } while (r.eat(','));
    r.need(']');
}
inline std::string write(const std::string& s) { std::string o = "\""; for (char c : s) { if (c == '"' || c == '\\') { o += '\\'; o += c; } else if (c == '\n') o += "\\n"; else o += c; } return o + "\""; }
inline std::string write(bool b) { return b ? "true" : "false"; }
inline std::string write(char c) { return write(std::string(1, c)); }
inline std::string write(double d) { std::ostringstream o; o << std::setprecision(12) << d; return o.str(); }
template <class T> requires(std::integral<T>) std::string write(T v) { return std::to_string(v); }
inline std::string write(ListNode* n) { std::string o = "["; int k = 0; for (; n; n = n->next) { if (++k > 100000) throw std::runtime_error("Returned list has a cycle"); o += (k > 1 ? "," : "") + std::to_string(n->val); } return o + "]"; }
inline std::string write(TreeNode* r) {
    std::vector<std::string> v; std::queue<TreeNode*> q; if (r) q.push(r);
    while (!q.empty()) { auto n = q.front(); q.pop(); if (!n) { v.push_back("null"); continue; } v.push_back(std::to_string(n->val)); q.push(n->left); q.push(n->right); }
    while (!v.empty() && v.back() == "null") v.pop_back();
    std::string o = "["; for (size_t k = 0; k < v.size(); ++k) o += (k ? "," : "") + v[k]; return o + "]";
}
template <class T> std::string write(const std::vector<T>& v) { std::string o = "["; for (size_t k = 0; k < v.size(); ++k) { if (k) o += ","; T x = v[k]; o += write(x); } return o + "]"; }

using Lines = std::vector<std::string>;
template <class C, class R, class... A> std::string call(C& obj, R (C::*m)(A...), const Lines& in, int out) {
    if (in.size() != sizeof...(A)) throw std::runtime_error("This method needs " + std::to_string(sizeof...(A)) + " input line(s) per case, got " + std::to_string(in.size()));
    std::tuple<std::decay_t<A>...> args{};
    size_t k = 0;
    std::apply([&](auto&... x) { (([&] { Reader r(in[k++]); read(r, x); }()), ...); }, args);
    std::string result = "null";
    if constexpr (std::is_void_v<R>) std::apply([&](auto&... x) { (obj.*m)(static_cast<A>(x)...); }, args);
    else { R r = std::apply([&](auto&... x) -> R { return (obj.*m)(static_cast<A>(x)...); }, args); if (out < 0) result = write(r); }
    if (out >= 0) { int j = 0; std::apply([&](auto&... x) { ((j++ == out ? (void)(result = write(x)) : (void)0), ...); }, args); }
    return result;
}
template <class C, class R, class... A> std::string call(C& obj, R (C::*m)(A...) const, const Lines& in, int out) { return call(obj, reinterpret_cast<R (C::*)(A...)>(m), in, out); }

// Splits "[[1,2],[3]]" into raw argument lists, used by design problems.
inline std::vector<Lines> split2(const std::string& s) {
    std::vector<Lines> all; int depth = 0; bool q = false; std::string cur;
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (q) { cur += c; if (c == '\\') cur += s[++i]; else if (c == '"') q = false; continue; }
        if (c == '"') { q = true; cur += c; continue; }
        if (c == '[') { if (++depth == 2) { all.push_back({}); cur.clear(); continue; } if (depth == 1) continue; }
        if (c == ']') { if (depth-- == 2) { if (!cur.empty()) all.back().push_back(cur); cur.clear(); continue; } if (depth == 0) continue; }
        if (c == ',' && depth == 2) { all.back().push_back(cur); cur.clear(); continue; }
        if (depth >= 2 && !isspace((unsigned char)c)) cur += c;
    }
    return all;
}
template <class F> int run(const char* file, F one) {
    std::ifstream f(file); std::string line; std::vector<Lines> cases;
    while (std::getline(f, line)) { if (!line.empty() && line.back() == '\r') line.pop_back(); if (line == "#CASE") cases.push_back({}); else cases.back().push_back(line); }
    for (size_t k = 0; k < cases.size(); ++k) {
        auto t0 = std::chrono::steady_clock::now(); std::string tail;
        try { tail = "OK " + one(cases[k]); } catch (const std::exception& e) { tail = "ERR " + write(std::string(e.what())); }
        double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
        std::cout << "\n@@CASE " << k << " " << std::fixed << std::setprecision(3) << ms << " " << tail << std::endl;
    }
    return 0;
}
}  // namespace lc
