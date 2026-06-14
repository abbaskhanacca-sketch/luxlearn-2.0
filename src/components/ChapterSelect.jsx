import { BookOpen, CheckCircle2, Clock } from 'lucide-react';

/**
 * Chapter selection grid
 */
export function ChapterSelect({ chapters, vocabulary, progress, onSelect }) {
    // Calculate stats for each chapter
    const getChapterStats = (chapterId) => {
        const chapterCards = vocabulary.filter(v => v.chapter === chapterId);
        const total = chapterCards.length;
        let mastered = 0;
        let learning = 0;

        chapterCards.forEach(card => {
            const cardProgress = progress[card.id];
            if (cardProgress?.mastered) {
                mastered++;
            } else if (cardProgress) {
                learning++;
            }
        });

        const percentComplete = total > 0 ? Math.round((mastered / total) * 100) : 0;

        return { total, mastered, learning, percentComplete };
    };

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {chapters.map((chapter) => {
                const stats = getChapterStats(chapter.id);

                return (
                    <button
                        key={chapter.id}
                        onClick={() => onSelect(chapter.id)}
                        className="card p-5 text-left transition-all duration-200 hover:shadow-md hover:border-blue-200 active:scale-[0.98] press-effect"
                    >
                        <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500 font-semibold">
                                    {chapter.id}
                                </div>
                                <div>
                                    <h3 className="font-semibold text-gray-800 text-sm leading-tight">
                                        {chapter.name}
                                    </h3>
                                    <span className="text-xs text-gray-400">
                                        {stats.total} cards
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Progress bar */}
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-3">
                            <div
                                className="h-full bg-gradient-to-r from-blue-400 to-blue-500 rounded-full transition-all duration-500"
                                style={{ width: `${stats.percentComplete}%` }}
                            />
                        </div>

                        {/* Stats */}
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                            <div className="flex items-center gap-1">
                                <CheckCircle2 size={14} className="text-green-500" />
                                <span>{stats.mastered} mastered</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <Clock size={14} className="text-orange-500" />
                                <span>{stats.learning} learning</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <BookOpen size={14} className="text-blue-500" />
                                <span>{stats.total - stats.mastered - stats.learning} new</span>
                            </div>
                        </div>
                    </button>
                );
            })}
        </div>
    );
}
