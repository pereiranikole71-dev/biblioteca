import { type FormEvent, useEffect, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  LogIn,
  LogOut,
  MessageSquarePlus,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { BookSuggestion, StudentUser } from '../types';
import { api } from '../lib/api';

interface SuggestionsViewProps {
  studentToken: string | null;
  student: StudentUser | null;
  onStudentAuthenticated: (token: string, student: StudentUser) => void;
  onStudentLogout: () => void;
}

export function SuggestionsView({
  studentToken,
  student,
  onStudentAuthenticated,
  onStudentLogout,
}: SuggestionsViewProps) {
  const [suggestions, setSuggestions] = useState<BookSuggestion[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  // Student Account Panel State
  const [authTab, setAuthTab] = useState<'login' | 'register'>('register');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCourse, setRegCourse] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Suggestion Form State
  const [bookTitle, setBookTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Literatura Brasileira');
  const [justification, setJustification] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);
  const [suggestionNotice, setSuggestionNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadSuggestions = async () => {
    setLoadingList(true);
    try {
      const res = await api.getSuggestions();
      setSuggestions(res.suggestions);
    } catch {
      // Keep UI responsive if empty
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadSuggestions();
  }, []);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await api.registerStudent({
        name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        grade_or_course: regCourse.trim(),
        password: regPassword,
      });
      setRegPassword('');
      onStudentAuthenticated(res.token, res.student);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Não foi possível criar a conta.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await api.loginStudent({
        email: loginEmail.trim().toLowerCase(),
        password: loginPassword,
      });
      setLoginPassword('');
      onStudentAuthenticated(res.token, res.student);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'E-mail ou senha inválidos.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSubmitSuggestion = async (e: FormEvent) => {
    e.preventDefault();
    setSuggestionNotice(null);
    setSubmittingSuggestion(true);
    try {
      await api.submitSuggestion(
        {
          book_title: bookTitle.trim(),
          author: author.trim(),
          category: category.trim(),
          justification: justification.trim(),
          is_anonymous: !student || isAnonymous,
        },
        studentToken
      );
      setBookTitle('');
      setAuthor('');
      setJustification('');
      setSuggestionNotice({
        type: 'success',
        text:
          !student || isAnonymous
            ? 'Sua sugestão anônima foi enviada para avaliação da gerência da biblioteca.'
            : 'Sua sugestão foi registrada com sucesso e será avaliada pela gerência.',
      });
      await loadSuggestions();
    } catch (err) {
      setSuggestionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível enviar a sugestão.',
      });
    } finally {
      setSubmittingSuggestion(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 pb-20">
      <div className="pb-6 border-b border-teal-100">
        <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
          Participação Estudantil &amp; Conta Institucional
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-slate-950">
          Sugestões de Livros e Cadastro de Alunos
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Crie sua conta com e-mail institucional ou envie sugestões de novos títulos de forma totalmente anônima. Todas as indicações são avaliadas e respondidas pela gerência da biblioteca.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Student Account (Institutional Email + Password) */}
        <div className="lg:col-span-5 space-y-6">
          {student ? (
            <div className="bg-teal-50/70 border border-teal-200 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono uppercase tracking-widest text-teal-700 inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Conta Institucional Conectada</span>
                  </p>
                  <h2 className="mt-2 font-serif text-2xl font-semibold text-slate-950">
                    {student.name}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 font-mono">{student.email}</p>
                  {student.grade_or_course && (
                    <p className="text-xs text-teal-800 mt-1">{student.grade_or_course}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onStudentLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-teal-200 text-xs font-medium text-slate-700 hover:border-teal-600"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sair</span>
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed pt-3 border-t border-teal-200/70">
                Mesmo conectado à sua conta institucional, você pode optar por enviar sugestões de forma anônima marcando a opção no formulário ao lado.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-teal-200 p-6">
              <div className="flex items-center gap-2 pb-4 border-b border-teal-100">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium border transition-colors ${
                    authTab === 'register'
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-teal-50/40 text-slate-700 border-teal-200 hover:border-teal-500'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Criar conta</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium border transition-colors ${
                    authTab === 'login'
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-teal-50/40 text-slate-700 border-teal-200 hover:border-teal-500'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Entrar</span>
                </button>
              </div>

              {authTab === 'register' ? (
                <form onSubmit={handleRegister} className="mt-5 space-y-4">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-slate-950">
                      Cadastro de Estudante
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Utilize seu e-mail institucional e crie uma senha de acesso.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="student-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Nome completo *
                    </label>
                    <input
                      id="student-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Ex.: Ana Luiza Ferreira"
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="student-email" className="block text-xs font-medium text-slate-700 mb-1">
                      E-mail institucional *
                    </label>
                    <input
                      id="student-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nome@escola.edu.br"
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="student-course" className="block text-xs font-medium text-slate-700 mb-1">
                      Turma ou curso (opcional)
                    </label>
                    <input
                      id="student-course"
                      type="text"
                      maxLength={80}
                      value={regCourse}
                      onChange={(e) => setRegCourse(e.target.value)}
                      placeholder="Ex.: 2º Ano B · Ensino Médio"
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="student-password" className="block text-xs font-medium text-slate-700 mb-1">
                      Senha *
                    </label>
                    <input
                      id="student-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Mínimo de 6 caracteres"
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                    />
                  </div>

                  {authError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-900">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 px-4 bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors"
                  >
                    {authLoading ? 'Cadastrando...' : 'Criar conta de aluno'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <h2 className="font-serif text-xl font-semibold text-slate-950">
                      Acessar Conta Institucional
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Entre com seu e-mail institucional e senha cadastrada.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
                      E-mail institucional *
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nome@escola.edu.br"
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1">
                      Senha *
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Sua senha"
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                    />
                  </div>

                  {authError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-900">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 px-4 bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors"
                  >
                    {authLoading ? 'Entrando...' : 'Entrar'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Book Suggestion Form */}
        <div className="lg:col-span-7">
          <form onSubmit={handleSubmitSuggestion} className="bg-white border border-teal-200 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-teal-100">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-teal-700 inline-flex items-center gap-1.5">
                  <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                  <span>Caixa de Sugestões</span>
                </p>
                <h2 className="mt-1 font-serif text-2xl font-semibold text-slate-950">
                  Sugerir Livro para a Biblioteca
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1">
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{!student || isAnonymous ? 'Envio Anônimo' : `Identificado: ${student.name}`}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sug-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Título do livro sugerido *
                </label>
                <input
                  id="sug-title"
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder="Ex.: O Cortiço"
                  className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="sug-author" className="block text-xs font-medium text-slate-700 mb-1">
                  Autor(a) (opcional)
                </label>
                <input
                  id="sug-author"
                  type="text"
                  maxLength={140}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Ex.: Aluísio Azevedo"
                  className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sug-category" className="block text-xs font-medium text-slate-700 mb-1">
                Categoria ou área temática
              </label>
              <input
                id="sug-category"
                type="text"
                maxLength={80}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex.: Literatura Brasileira, Ciências, História..."
                className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="sug-justification" className="block text-xs font-medium text-slate-700 mb-1">
                Por que este livro seria importante no acervo? *
              </label>
              <textarea
                id="sug-justification"
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Conte como esta obra ajudaria nas aulas, pesquisas ou leituras dos alunos..."
                className="w-full p-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
              />
            </div>

            {student ? (
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer bg-teal-50/50 border border-teal-100 p-3">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-teal-700"
                />
                <span>
                  Enviar esta sugestão de forma anônima (seu nome e e-mail institucional não serão exibidos nem salvos na sugestão).
                </span>
              </label>
            ) : (
              <p className="text-xs text-slate-600 bg-teal-50/50 border border-teal-100 p-3">
                Sem login, sua sugestão é enviada automaticamente de forma <strong>100% anônima</strong>. Se desejar identificar sua sugestão, faça login ao lado com seu e-mail institucional.
              </p>
            )}

            {suggestionNotice && (
              <div
                className={`p-3 text-xs border ${
                  suggestionNotice.type === 'success'
                    ? 'bg-teal-50 border-teal-200 text-teal-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <div className="flex items-start gap-2">
                  {suggestionNotice.type === 'success' && (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-700" aria-hidden="true" />
                  )}
                  <span>{suggestionNotice.text}</span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingSuggestion}
              className="px-6 py-2.5 bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              {submittingSuggestion ? 'Enviando sugestão...' : 'Enviar sugestão'}
            </button>
          </form>
        </div>
      </div>

      {/* Community Suggestions & Manager Responses */}
      <section className="mt-14 pt-10 border-t border-teal-100" aria-labelledby="suggestions-list-heading">
        <div className="pb-5 border-b border-teal-100">
          <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
            Acompanhamento e Retorno da Gerência
          </p>
          <h2 id="suggestions-list-heading" className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-slate-950">
            Sugestões Enviadas pelos Alunos
          </h2>
        </div>

        {loadingList ? (
          <div className="py-10 text-sm text-slate-500">Carregando sugestões...</div>
        ) : suggestions.length === 0 ? (
          <div className="mt-6 bg-white border border-teal-200 p-10 text-center text-sm text-slate-600">
            Nenhuma sugestão registrada ainda. Seja o primeiro estudante a sugerir um livro!
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {suggestions.map((sug) => (
              <article key={sug.id} className="bg-white border border-teal-200 p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      {sug.display_author} ·{' '}
                      <span className="tabular-nums">
                        {new Date(sug.created_at).toLocaleDateString('pt-BR')}
                      </span>
                    </span>
                    <span
                      className={`font-medium ${
                        sug.status === 'Aprovada' || sug.status === 'Já no acervo'
                          ? 'text-teal-800'
                          : sug.status === 'Recusada'
                          ? 'text-slate-500'
                          : 'text-amber-700'
                      }`}
                    >
                      {sug.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif text-xl font-semibold text-slate-950">
                      {sug.book_title}
                    </h3>
                    {(sug.author || sug.category) && (
                      <p className="mt-1 text-xs text-slate-600">
                        {sug.author && <span>{sug.author}</span>}
                        {sug.author && sug.category && <span className="mx-1.5">·</span>}
                        {sug.category && <span>{sug.category}</span>}
                      </p>
                    )}
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{sug.justification}</p>
                </div>

                {sug.manager_reply && (
                  <div className="pt-4 border-t border-teal-100 bg-teal-50/60 p-4 space-y-1">
                    <p className="text-xs font-medium text-teal-900">Resposta da gerência da biblioteca</p>
                    <p className="text-sm text-slate-700 leading-relaxed">{sug.manager_reply}</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
