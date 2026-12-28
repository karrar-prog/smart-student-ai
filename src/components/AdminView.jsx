import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Trash2,
  LogOut,
  Users,
  ShieldCheck,
  CheckCircle2,
  Sun,
  Moon,
  Settings,
  Search,
  X,
} from 'lucide-react';
import {
  addSchool,
  deleteSchool,
  addStage,
  deleteStage,
  addSubject,
  deleteSubject,
  updateStudentJoinStatus,
  deleteStudent,
} from '../services/dbService';

const SUBJECT_ICONS = ['🔬', '📐', '🌍', '🕌', '📖', '🗺️', '⚡', '💻', '📚'];

export default function AdminView({
  dbState,
  theme,
  onToggleTheme,
  onOpenSettings,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState('schools'); // 'schools' | 'students'
  const [openForm, setOpenForm] = useState(null); // null | 'school' | 'stage' | 'subject'

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    dbState.schools[0]?.id || null
  );
  const [selectedStageId, setSelectedStageId] = useState(
    dbState.stages.find((st) => st.schoolId === dbState.schools[0]?.id)?.id ||
      null
  );

  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolCity, setNewSchoolCity] = useState('');
  const [newStageName, setNewStageName] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newTeacherName, setNewTeacherName] = useState('');
  const [newTeacherUser, setNewTeacherUser] = useState('');
  const [newTeacherPass, setNewTeacherPass] = useState('123');
  const [newSubjectIcon, setNewSubjectIcon] = useState('📚');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');

  const activeSchoolId = dbState.schools.some((s) => s.id === selectedSchoolId)
    ? selectedSchoolId
    : dbState.schools[0]?.id || null;

  const currentSchool = dbState.schools.find((s) => s.id === activeSchoolId);
  const schoolStages = dbState.stages.filter(
    (st) => st.schoolId === activeSchoolId
  );
  const activeStageId = schoolStages.some((st) => st.id === selectedStageId)
    ? selectedStageId
    : schoolStages[0]?.id || null;
  const currentStage = dbState.stages.find((st) => st.id === activeStageId);
  const stageSubjects = dbState.subjects.filter(
    (sub) => sub.stageId === activeStageId
  );

  const pendingStudents = dbState.students.filter(
    (s) => s.status === 'pending'
  );
  const approvedStudents = dbState.students.filter(
    (s) => s.status === 'approved'
  );

  const normalizeArabicName = (str = '') =>
    String(str)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const getWordSimilarity = (a, b) => {
    if (!a || !b) return 0;
    if (a.includes(b) || b.includes(a)) return 0.95;
    if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
    const bigramsA = [];
    for (let i = 0; i < a.length - 1; i++) bigramsA.push(a.slice(i, i + 2));
    const bigramsB = [];
    for (let i = 0; i < b.length - 1; i++) bigramsB.push(b.slice(i, i + 2));
    let matches = 0;
    const used = new Array(bigramsB.length).fill(false);
    for (const bgA of bigramsA) {
      const idx = bigramsB.findIndex((bgB, j) => !used[j] && bgB === bgA);
      if (idx !== -1) {
        used[idx] = true;
        matches++;
      }
    }
    return (2 * matches) / (bigramsA.length + bigramsB.length);
  };

  const filteredApprovedStudents = (() => {
    const cleanQ = normalizeArabicName(studentSearchQuery);
    if (!cleanQ) return approvedStudents;
    const queryTokens = cleanQ.split(' ').filter(Boolean);
    if (queryTokens.length === 0) return approvedStudents;

    return approvedStudents
      .map((std) => {
        const fullNorm = normalizeArabicName(std.name || '');
        const nameParts = fullNorm.split(' ').filter(Boolean);
        let score = 0;
        for (const qTok of queryTokens) {
          if (
            fullNorm.includes(qTok) ||
            nameParts.some((part) => part.includes(qTok) || qTok.includes(part))
          ) {
            score += 50;
            continue;
          }
          let bestSim = 0;
          for (const part of nameParts) {
            const sim = getWordSimilarity(qTok, part);
            if (sim > bestSim) bestSim = sim;
          }
          if (bestSim >= 0.45) score += Math.round(bestSim * 35);
        }
        return { std, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.std);
  })();

  const toggleForm = (key) =>
    setOpenForm((prev) => (prev === key ? null : key));

  const handleSelectSchool = (schoolId) => {
    setSelectedSchoolId(schoolId);
    const firstStage = dbState.stages.find((st) => st.schoolId === schoolId);
    setSelectedStageId(firstStage ? firstStage.id : null);
  };

  const handleConfirmDelete = () => {
    if (!confirmDelete) return;
    if (confirmDelete.type === 'school') {
      deleteSchool(confirmDelete.id);
      if (activeSchoolId === confirmDelete.id) {
        const remaining = dbState.schools.filter(
          (s) => s.id !== confirmDelete.id
        );
        setSelectedSchoolId(remaining[0]?.id || null);
      }
    } else if (confirmDelete.type === 'stage') {
      deleteStage(confirmDelete.id);
      if (activeStageId === confirmDelete.id) {
        const remaining = schoolStages.filter(
          (st) => st.id !== confirmDelete.id
        );
        setSelectedStageId(remaining[0]?.id || null);
      }
    } else if (confirmDelete.type === 'subject') {
      deleteSubject(confirmDelete.id);
    } else if (confirmDelete.type === 'student') {
      deleteStudent(confirmDelete.id);
    }
    setConfirmDelete(null);
  };

  const handleCreateSchool = (e) => {
    e.preventDefault();
    if (!newSchoolName.trim()) return;
    const created = addSchool({
      name: newSchoolName,
      city: newSchoolCity || 'العراق',
    });
    setNewSchoolName('');
    setNewSchoolCity('');
    setSelectedSchoolId(created.id);
    setSelectedStageId(null);
    setOpenForm(null);
  };

  const handleCreateStage = (e) => {
    e.preventDefault();
    if (!activeSchoolId || !newStageName.trim()) return;
    const created = addStage({ schoolId: activeSchoolId, name: newStageName });
    setNewStageName('');
    setSelectedStageId(created.id);
    setOpenForm(null);
  };

  const handleCreateSubject = (e) => {
    e.preventDefault();
    if (
      !activeSchoolId ||
      !activeStageId ||
      !newSubjectName.trim() ||
      !newTeacherUser.trim() ||
      !newTeacherPass.trim()
    ) {
      return;
    }
    addSubject({
      schoolId: activeSchoolId,
      stageId: activeStageId,
      name: `${newSubjectName.trim()} ${newSubjectIcon}`,
      icon: newSubjectIcon,
      teacherName: newTeacherName || 'أستاذ المادة',
      teacherUsername: newTeacherUser,
      teacherPassword: newTeacherPass,
    });
    setNewSubjectName('');
    setNewTeacherName('');
    setNewTeacherUser('');
    setNewTeacherPass('123');
    setOpenForm(null);
  };

  const getSchoolName = (id) =>
    dbState.schools.find((s) => s.id === id)?.name || 'غير محدد';
  const getStageName = (id) =>
    dbState.stages.find((st) => st.id === id)?.name || 'غير محدد';

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-slate-950 text-white relative">
      {/* نافذة تأكيد الحذف (للأستاذ: الاسم والمدرسة فقط + حذف / إلغاء) */}
      {confirmDelete && (
        <div
          onClick={() => setConfirmDelete(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-3xl max-w-xs w-full p-5 text-center space-y-4 shadow-2xl"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-black text-white">
                {confirmDelete.type === 'school'
                  ? 'حذف المدرسة؟'
                  : confirmDelete.type === 'stage'
                  ? 'حذف المرحلة؟'
                  : confirmDelete.type === 'student'
                  ? 'حذف الطالب؟'
                  : 'هل تريد حقاً حذف الأستاذ؟'}
              </h3>

              {confirmDelete.type === 'subject' ? (
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 text-right space-y-1.5 text-xs">
                  <p className="font-bold text-white">
                    الأستاذ:{' '}
                    <span className="text-amber-300">{confirmDelete.name}</span>
                  </p>
                  <p className="font-bold text-slate-300">
                    المدرسة:{' '}
                    <span className="text-emerald-300">
                      {confirmDelete.schoolName}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="text-xs font-bold text-amber-300">
                  {confirmDelete.name}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="btn-3d-rose py-2.5 rounded-xl text-xs font-black text-white cursor-pointer"
              >
                حذف
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* هيدر كلاسيكي مختصر */}
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="text-sm font-black text-white">الإدارة</h1>
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-indigo-300 cursor-pointer transition"
              title="الإعدادات"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer transition"
              title="المظهر"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4 text-indigo-600" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="p-2 bg-rose-950/70 hover:bg-rose-900 text-rose-300 rounded-xl cursor-pointer transition"
            title="خروج"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* شريط تبويب كلاسيكي نظيف */}
      <div className="px-4 py-2.5 bg-slate-900/60 border-b border-slate-800 shrink-0">
        <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-2xl border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('schools')}
            className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              activeTab === 'schools'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 text-amber-400" />
            <span>المدارس</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              activeTab === 'students'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-indigo-400" />
            <span>الطلاب</span>
            {pendingStudents.length > 0 && (
              <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">
                {pendingStudents.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* المحتوى */}
      <div className="p-4 space-y-3.5 flex-1 min-h-0 overflow-y-auto custom-scroll">
        {activeTab === 'students' ? (
          <div className="space-y-3.5">
            {pendingStudents.length > 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <h2 className="text-xs font-black text-amber-300">
                  الطلبات ({pendingStudents.length})
                </h2>

                {pendingStudents.map((std) => (
                  <div
                    key={std.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5"
                  >
                    <div>
                      <h3 className="text-xs font-black text-white">
                        {std.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {getSchoolName(std.schoolId)} •{' '}
                        {getStageName(std.stageId)}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateStudentJoinStatus(std.id, 'approved')
                        }
                        className="btn-3d-emerald py-1.5 rounded-xl text-xs font-black text-white cursor-pointer"
                      >
                        قبول
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateStudentJoinStatus(std.id, 'rejected')
                        }
                        className="bg-rose-950 hover:bg-rose-900 text-rose-300 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition"
                      >
                        رفض
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl py-2.5 px-3 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-slate-300">
                  لا توجد طلبات معلقة
                </span>
              </div>
            )}

            {/* البحث الذكي عن الطلاب */}
            <div className="bg-slate-900 border border-slate-800 focus-within:border-indigo-500 rounded-2xl px-3.5 py-2.5 flex items-center gap-2 transition">
              <Search className="w-4 h-4 text-indigo-400 shrink-0" />
              <input
                type="text"
                value={studentSearchQuery}
                onChange={(e) => setStudentSearchQuery(e.target.value)}
                placeholder="بحث عن طالب..."
                className="flex-1 bg-transparent text-xs font-bold text-white placeholder:text-slate-400 outline-none"
              />
              {studentSearchQuery && (
                <button
                  type="button"
                  onClick={() => setStudentSearchQuery('')}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-400">
                الطلاب ({filteredApprovedStudents.length})
              </h3>
              {filteredApprovedStudents.length === 0 ? (
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 text-center text-xs font-bold text-slate-400">
                  لا توجد نتائج
                </div>
              ) : (
                filteredApprovedStudents.map((std) => (
                  <div
                    key={std.id}
                    className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white truncate">
                        {std.name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {getSchoolName(std.schoolId)} •{' '}
                        {getStageName(std.stageId)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="bg-amber-500/15 text-amber-300 text-[11px] font-black px-2 py-1 rounded-lg">
                        💎 {std.points || 0}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            type: 'student',
                            id: std.id,
                            name: std.name,
                          })
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/50 rounded-lg cursor-pointer transition"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* 1. المدارس */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black text-white">
                  المدارس{' '}
                  <span className="text-slate-400 font-bold">
                    ({dbState.schools.length})
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => toggleForm('school')}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-black flex items-center gap-1 cursor-pointer transition"
                >
                  {openForm === 'school' ? (
                    <X className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>{openForm === 'school' ? 'إغلاق' : 'إضافة'}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {dbState.schools.map((sch) => {
                  const isSelected = sch.id === activeSchoolId;
                  return (
                    <div
                      key={sch.id}
                      onClick={() => handleSelectSchool(sch.id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                        isSelected
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/60'
                          : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <span>{sch.name}</span>
                      {dbState.schools.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDelete({
                              type: 'school',
                              id: sch.id,
                              name: sch.name,
                            });
                          }}
                          className="p-0.5 text-slate-400 hover:text-rose-400 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {openForm === 'school' && (
                <form
                  onSubmit={handleCreateSchool}
                  className="pt-2 border-t border-slate-800 flex gap-2"
                >
                  <input
                    type="text"
                    required
                    value={newSchoolName}
                    onChange={(e) => setNewSchoolName(e.target.value)}
                    placeholder="اسم المدرسة"
                    className="flex-1 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={newSchoolCity}
                    onChange={(e) => setNewSchoolCity(e.target.value)}
                    placeholder="المدينة"
                    className="w-24 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-2.5 py-2 text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="btn-3d-amber text-white font-black text-xs px-3.5 py-2 rounded-xl shrink-0 cursor-pointer"
                  >
                    حفظ
                  </button>
                </form>
              )}
            </div>

            {/* 2. المراحل */}
            {currentSchool && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-black text-white truncate">
                    المراحل{' '}
                    <span className="text-slate-400 font-bold">
                      • {currentSchool.name}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => toggleForm('stage')}
                    className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer transition"
                  >
                    {openForm === 'stage' ? (
                      <X className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>{openForm === 'stage' ? 'إغلاق' : 'إضافة'}</span>
                  </button>
                </div>

                {schoolStages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-2">
                    لا توجد مراحل
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {schoolStages.map((stg) => {
                      const isSelected = stg.id === activeStageId;
                      return (
                        <div
                          key={stg.id}
                          onClick={() => setSelectedStageId(stg.id)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                            isSelected
                              ? 'bg-indigo-600/25 text-indigo-300 border-indigo-500/60'
                              : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <span>{stg.name}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDelete({
                                type: 'stage',
                                id: stg.id,
                                name: stg.name,
                              });
                            }}
                            className="p-0.5 text-slate-400 hover:text-rose-400 transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {openForm === 'stage' && (
                  <form
                    onSubmit={handleCreateStage}
                    className="pt-2 border-t border-slate-800 flex gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={newStageName}
                      onChange={(e) => setNewStageName(e.target.value)}
                      placeholder="اسم المرحلة..."
                      className="flex-1 bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                    <button
                      type="submit"
                      className="btn-3d-indigo text-white font-black text-xs px-3.5 py-2 rounded-xl shrink-0 cursor-pointer"
                    >
                      حفظ
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* 3. الأساتذة والمواد */}
            {currentSchool && currentStage && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-black text-white truncate">
                    الأساتذة{' '}
                    <span className="text-slate-400 font-bold">
                      • {currentStage.name}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => toggleForm('subject')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer transition"
                  >
                    {openForm === 'subject' ? (
                      <X className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>{openForm === 'subject' ? 'إغلاق' : 'إضافة'}</span>
                  </button>
                </div>

                {openForm === 'subject' && (
                  <form
                    onSubmit={handleCreateSubject}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2.5"
                  >
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                      {SUBJECT_ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setNewSubjectIcon(ic)}
                          className={`w-8 h-8 rounded-lg border text-sm shrink-0 cursor-pointer transition ${
                            newSubjectIcon === ic
                              ? 'bg-emerald-600/25 border-emerald-500'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newSubjectName}
                        onChange={(e) => setNewSubjectName(e.target.value)}
                        placeholder="المادة"
                        className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-2.5 py-2 text-xs text-white outline-none"
                      />
                      <input
                        type="text"
                        value={newTeacherName}
                        onChange={(e) => setNewTeacherName(e.target.value)}
                        placeholder="الأستاذ"
                        className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-2.5 py-2 text-xs text-white outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={newTeacherUser}
                        onChange={(e) => setNewTeacherUser(e.target.value)}
                        placeholder="اليوزر"
                        className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-2.5 py-2 text-xs text-white outline-none"
                      />
                      <input
                        type="text"
                        required
                        value={newTeacherPass}
                        onChange={(e) => setNewTeacherPass(e.target.value)}
                        placeholder="الرمز"
                        className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-2.5 py-2 text-xs text-white outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full btn-3d-emerald py-2 rounded-xl text-xs font-black text-white cursor-pointer"
                    >
                      حفظ
                    </button>
                  </form>
                )}

                {stageSubjects.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-2">
                    لا توجد مواد
                  </p>
                ) : (
                  <div className="space-y-2">
                    {stageSubjects.map((sub) => (
                      <div
                        key={sub.id}
                        className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <h3 className="text-xs font-black text-white truncate">
                            {sub.name}
                          </h3>
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {sub.teacherName} • {sub.teacherUsername} /{' '}
                            {sub.teacherPassword}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              type: 'subject',
                              id: sub.id,
                              name: sub.teacherName,
                              schoolName: getSchoolName(sub.schoolId),
                            })
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/50 rounded-lg cursor-pointer transition shrink-0"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
