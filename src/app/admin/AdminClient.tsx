'use client';

import { adminToggleQuiz, adminToggleAnswers, adminResetUser, adminDeleteUser, adminAddQuestion, adminDeleteQuestion, adminSetTeamRole } from '@/lib/actions';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface AdminQuestion {
  id: number;
  question_text: string;
  options: string[];
  correct_options: number[];
  sort_order: number;
}

interface Quiz {
  id: number;
  title: string;
  passage_ref: string;
  passage_text: string;
  is_unlocked: boolean;
  answers_unlocked: boolean;
  sort_order: number;
  questions: AdminQuestion[];
}

interface User {
  id: number;
  name: string;
  email: string;
  team_id: number;
  team_name: string;
  is_admin: boolean;
  team_role: 'member' | 'captain' | 'vice-captain';
  quiz_count: number;
  total_score: number;
}

interface Team {
  id: number;
  name: string;
  color: string;
  total_score: number;
}

interface Props {
  quizzes: Quiz[];
  users: User[];
  teams: Team[];
}

export function AdminClient({ quizzes, users, teams }: Props) {
  const [activeTab, setActiveTab] = useState<'quizzes' | 'users' | 'teams'>('quizzes');
  const [newQuestionQuizId, setNewQuestionQuizId] = useState<number | null>(null);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newOptions, setNewOptions] = useState(['', '', '', '']);
  const [newCorrectOptions, setNewCorrectOptions] = useState<number[]>([]);
  const router = useRouter();

  const handleToggleQuiz = async (quizId: number, unlocked: boolean) => {
    await adminToggleQuiz(quizId, unlocked);
    router.refresh();
  };

  const handleToggleAnswers = async (quizId: number, unlocked: boolean) => {
    await adminToggleAnswers(quizId, unlocked);
    router.refresh();
  };

  const handleResetUser = async (userId: number, userName: string) => {
    if (!confirm(`Are you sure you want to reset ${userName}? This will delete all their quiz submissions and learnings.`)) {
      return;
    }
    await adminResetUser(userId);
    router.refresh();
  };

  const handleAddQuestion = async (quizId: number) => {
    if (!newQuestionText.trim()) return;
    const validOptions = newOptions.filter(o => o.trim());
    if (validOptions.length < 2) {
      alert('Please provide at least 2 options');
      return;
    }
    if (newCorrectOptions.length === 0) {
      alert('Please select at least one correct answer');
      return;
    }

    await adminAddQuestion(quizId, newQuestionText, validOptions, newCorrectOptions);
    setNewQuestionQuizId(null);
    setNewQuestionText('');
    setNewOptions(['', '', '', '']);
    setNewCorrectOptions([]);
    router.refresh();
  };

  const handleDeleteQuestion = async (questionId: number) => {
    if (!confirm('Are you sure you want to delete this question?')) return;
    await adminDeleteQuestion(questionId);
    router.refresh();
  };

  const handleDeleteUser = async (userId: number, userName: string) => {
    if (!confirm(`Permanently delete ${userName}? This will remove their account, quiz submissions, learnings, and progress.`)) {
      return;
    }
    await adminDeleteUser(userId);
    router.refresh();
  };

  const handleSetTeamRole = async (userId: number, role: 'member' | 'captain' | 'vice-captain') => {
    await adminSetTeamRole(userId, role);
    router.refresh();
  };

  const toggleCorrectOption = (index: number) => {
    setNewCorrectOptions(prev => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  return (
    <div className="space-y-8">
      {/* Tabs */}
      <div className="flex gap-2 border-b border-stone-300">
        {(['quizzes', 'users', 'teams'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-3 font-bold capitalize transition-all ${
              activeTab === tab
                ? 'border-b-4 border-burning-orange text-burning-orange'
                : 'text-stone-500 hover:text-stone-700'
            }`}
          >
            {tab === 'quizzes' ? '📝 Quizzes' : tab === 'users' ? '👥 Users' : '🏠 Teams'}
          </button>
        ))}
      </div>

      {/* Quizzes Tab */}
      {activeTab === 'quizzes' && (
        <div className="space-y-6">
          {quizzes.map(quiz => (
            <div key={quiz.id} className="card-parchment">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold text-stone-800">{quiz.title}</h3>
                  <p className="text-stone-600">📖 {quiz.passage_ref}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleToggleQuiz(quiz.id, !quiz.is_unlocked)}
                    className={`px-4 py-2 rounded-lg font-bold transition-all ${
                      quiz.is_unlocked
                        ? 'bg-green-100 text-green-700 border border-green-500 hover:bg-green-200'
                        : 'bg-red-100 text-red-700 border border-red-500 hover:bg-red-200'
                    }`}
                  >
                    {quiz.is_unlocked ? '🔓 Unlocked' : '🔒 Locked'}
                  </button>
                  <button
                    onClick={() => handleToggleAnswers(quiz.id, !quiz.answers_unlocked)}
                    className={`px-4 py-2 rounded-lg font-bold transition-all ${
                      quiz.answers_unlocked
                        ? 'bg-green-100 text-green-700 border border-green-500 hover:bg-green-200'
                        : 'bg-red-100 text-red-700 border border-red-500 hover:bg-red-200'
                    }`}
                  >
                    {quiz.answers_unlocked ? '🔓 Answers Unlocked' : '🔒 Answers Locked'}
                  </button>
                </div>
              </div>

              <div className="bg-white/50 rounded-lg p-4 mb-4">
                <p className="text-stone-700">{quiz.passage_text}</p>
              </div>

              {/* Add Question Form */}
              {newQuestionQuizId === quiz.id ? (
                <div className="border-2 border-burning-orange/30 rounded-lg p-4 bg-burning-orange/5">
                  <h4 className="font-bold text-stone-800 mb-3">Add New Question</h4>
                  <input
                    type="text"
                    value={newQuestionText}
                    onChange={e => setNewQuestionText(e.target.value)}
                    placeholder="Question text..."
                    className="w-full bg-white border border-stone-300 rounded-lg px-4 py-2 mb-3"
                  />
                  <div className="space-y-2 mb-3">
                    {newOptions.map((opt, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={newCorrectOptions.includes(i)}
                          onChange={() => toggleCorrectOption(i)}
                          className="w-5 h-5 accent-green-600"
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={e => {
                            const newOpts = [...newOptions];
                            newOpts[i] = e.target.value;
                            setNewOptions(newOpts);
                          }}
                          placeholder={`Option ${String.fromCharCode(65 + i)}`}
                          className="flex-1 bg-white border border-stone-300 rounded-lg px-3 py-1"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAddQuestion(quiz.id)}
                      className="btn-primary text-sm !px-4 !py-2"
                    >
                      Save Question
                    </button>
                    <button
                      onClick={() => setNewQuestionQuizId(null)}
                      className="bg-stone-200 text-stone-700 px-4 py-2 rounded-lg font-bold text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setNewQuestionQuizId(quiz.id)}
                  className="text-burning-orange font-bold hover:underline"
                >
                  + Add Question
                </button>
              )}

              {/* Existing Questions */}
              {quiz.questions.length > 0 && (
                <div className="space-y-2 mb-4">
                  <h4 className="font-bold text-stone-700">Questions ({quiz.questions.length})</h4>
                  {quiz.questions.map((question, index) => (
                    <div key={question.id} className="flex flex-col sm:flex-row sm:items-start gap-3 bg-white/60 border border-stone-200 rounded-lg p-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-stone-800 break-words">
                          {index + 1}. {question.question_text}
                        </p>
                        <p className="text-xs text-stone-500 mt-1 break-words">
                          {question.options.map((option, optionIndex) =>
                            `${String.fromCharCode(65 + optionIndex)}: ${option}${question.correct_options.includes(optionIndex) ? ' ✓' : ''}`
                          ).join(' • ')}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteQuestion(question.id)}
                        className="self-end sm:self-auto bg-red-100 text-red-700 border border-red-300 px-3 py-2 rounded-lg text-sm font-bold hover:bg-red-200 transition"
                      >
                        🗑 Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="card-parchment">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b-2 border-stone-300">
                  <th className="text-left py-3 px-2 text-stone-600 font-bold">Name</th>
                  <th className="text-left py-3 px-2 text-stone-600 font-bold">Email</th>
                  <th className="text-left py-3 px-2 text-stone-600 font-bold">Team</th>
                  <th className="text-left py-3 px-2 text-stone-600 font-bold">Team Role</th>
                  <th className="text-left py-3 px-2 text-stone-600 font-bold">Quizzes</th>
                  <th className="text-left py-3 px-2 text-stone-600 font-bold">Score</th>
                  <th className="text-left py-3 px-2 text-stone-600 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(user => (
                  <tr key={user.id} className="border-b border-stone-200 hover:bg-white/50">
                    <td className="py-3 px-2 font-bold text-stone-800">
                      {user.name}
                      {user.is_admin && <span className="ml-2 text-xs bg-gold/20 text-gold-dark px-2 py-0.5 rounded">Admin</span>}
                    </td>
                    <td className="py-3 px-2 text-stone-600">{user.email}</td>
                    <td className="py-3 px-2 text-stone-600">{user.team_name}</td>
                    <td className="py-3 px-2">
                      <select
                        value={user.team_role}
                        onChange={e => handleSetTeamRole(user.id, e.target.value as 'member' | 'captain' | 'vice-captain')}
                        className="bg-white border border-stone-300 rounded-lg px-2 py-1 text-sm text-stone-700"
                      >
                        <option value="member">Member</option>
                        <option value="vice-captain">Vice-captain</option>
                        <option value="captain">Captain</option>
                      </select>
                    </td>
                    <td className="py-3 px-2 text-stone-600">{user.quiz_count}</td>
                    <td className="py-3 px-2 text-gold-dark font-bold">{user.total_score}</td>
                    <td className="py-3 px-2">
                      <button
                        onClick={() => handleResetUser(user.id, user.name)}
                        className="bg-red-100 text-red-700 px-3 py-1 rounded text-sm font-bold hover:bg-red-200 transition"
                      >
                        Reset
                      </button>
                      <button
                        onClick={() => handleDeleteUser(user.id, user.name)}
                        className="ml-2 bg-red-100 text-red-700 px-3 py-1 rounded text-sm font-bold hover:bg-red-200 transition"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {users.length === 0 && (
            <p className="text-center text-stone-500 py-8">No users registered yet.</p>
          )}
        </div>
      )}

      {/* Teams Tab */}
      {activeTab === 'teams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map(team => (
            <div key={team.id} className="card-parchment flex items-center gap-4">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-xl"
                style={{ backgroundColor: team.color }}
              >
                {team.name.charAt(0)}
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-stone-800">{team.name}</h3>
                <p className="text-stone-600">
                  {users.filter(u => u.team_id === team.id).length} members
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-gold-dark">{team.total_score}</p>
                <p className="text-stone-500 text-sm">points</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
