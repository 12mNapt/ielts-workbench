import type { Question, ReadingTest } from '@/lib/types'

export interface ReadingContentItem {
  test: ReadingTest
  questions: Question[]
}

/**
 * 内置示例题库 · 阅读
 *
 * 全部为原创英文内容，仅用于演示数据格式与练习流程，不是真题。
 * 若要练真题，请用导入功能把你自己的材料加进来（格式见 docs/04-content-schema.md）。
 */
export const READING_CONTENT: ReadingContentItem[] = [
  {
    test: {
      id: 'r-demo-01',
      subject: 'reading',
      title: 'The Return of the Urban Bee',
      subtitle: '城市养蜂为什么重新流行，以及它未必是环保',
      difficulty: 3,
      durationSec: 20 * 60,
      tags: ['environment', 'urban', 'animals'],
      source: 'builtin',
      passage: [
        {
          index: 0,
          text: 'For most of the twentieth century, the honeybee was a creature of the countryside. Hives belonged on farms and in orchards, where they pollinated crops and produced honey in quantities worth selling. Cities were considered hostile territory: too little forage, too much concrete, and, in many places, rules that treated livestock as incompatible with dense housing. Over the past fifteen years the picture has inverted. Rooftop hives now sit above banks and hotels in London, Paris, Melbourne and Toronto, and beekeeping courses in major cities fill up within days.',
        },
        {
          index: 1,
          text: 'The change in regulation was gradual rather than dramatic. By the 1990s most European cities already permitted hives on private property; what they lacked was any coherent framework for managing them. Rules were often inherited from agricultural law, written for farms rather than rooftops, and enforcement was patchy. It was not until councils began to treat urban agriculture as a public good — something to be encouraged rather than tolerated — that the paperwork followed. Today a hobbyist in most cities needs no licence at all, though a few municipalities require registration once a keeper passes a certain number of hives.',
        },
        {
          index: 2,
          text: "Ecologists offer a more interesting explanation for the bees' success than regulation. Cities, they point out, are unintentionally good habitat. The urban heat island keeps colonies warmer through winter, reducing the energy they must spend keeping the nest at the right temperature. Gardens, parks, cemeteries and railway embankments provide a long, overlapping sequence of flowers, often a wider variety than a single field of one crop. Urban forage is also usually free of the agricultural insecticides that have made farmland increasingly difficult.",
        },
        {
          index: 3,
          text: 'None of this means cities are a paradise. A dense cluster of hives can strip the local supply of nectar and pollen within a few hundred metres, leaving wild bees and hoverflies — which pollinate many plants that honeybees ignore — with less to eat. Researchers have begun to argue that the popularity of beekeeping has been mistaken for conservation. Keeping honeybees does not protect endangered wild pollinators; it may compete with them. The distinction matters because a thriving hive is easy to photograph and a declining bumblebee is not.',
        },
        {
          index: 4,
          text: 'Evidence for how colonies actually fare has improved with technology. A study in Melbourne fitted hives with thermal sensors and weight scales, transmitting readings every few minutes. Over three years, colonies in the inner city survived winter at noticeably higher rates than those on the agricultural fringe. The sensors also revealed something less expected: the bees held their brood temperature within a very narrow band regardless of conditions outside, which suggests that food supply, not temperature, is the real constraint on colony growth in cities.',
        },
        {
          index: 5,
          text: 'What follows is not a ban but a limit. Several cities now cap the number of hives per square kilometre, and a few require keepers to show that forage exists nearby before new colonies are installed. The evidence points in one direction: urban bees do well where flowers are plentiful and hives are sparse, and poorly where the opposite is true. Encouraging variety — flowering trees, neglected corners, unmown verges — helps every pollinator, including the ones nobody photographs.',
        },
      ],
    },
    questions: [
      {
        id: 'r-demo-01-q01',
        testId: 'r-demo-01',
        order: 1,
        type: 'tfng',
        prompt: 'Urban beekeeping was illegal in most cities until the 1990s.',
        answer: 'false',
        explanation:
          '第一段只说城市被认为不适合养蜂，第二段明确「By the 1990s most European cities already permitted hives」——1990 年代已经是允许的，只是缺乏规范，所以题干的 illegal 与原文矛盾。',
        evidence: {
          paragraphIndex: 1,
          quote: 'By the 1990s most European cities already permitted hives on private property',
        },
      },
      {
        id: 'r-demo-01-q02',
        testId: 'r-demo-01',
        order: 2,
        type: 'tfng',
        prompt: 'Urban areas can offer bees a wider variety of flowers than a single farm does.',
        answer: 'true',
        explanation:
          '第二段说城市里花园、公园、墓地、铁路边坡提供了连续花源，「often a wider variety than a single field of one crop」，与题干一致。',
        evidence: {
          paragraphIndex: 2,
          quote: 'often a wider variety than a single field of one crop',
        },
      },
      {
        id: 'r-demo-01-q03',
        testId: 'r-demo-01',
        order: 3,
        type: 'tfng',
        prompt: 'The author argues that keeping honeybees protects endangered wild pollinators.',
        answer: 'false',
        explanation:
          '第三段说得很直接：「Keeping honeybees does not protect endangered wild pollinators; it may compete with them.」作者的观点与题干相反。',
        evidence: {
          paragraphIndex: 3,
          quote: 'Keeping honeybees does not protect endangered wild pollinators; it may compete with them.',
        },
      },
      {
        id: 'r-demo-01-q04',
        testId: 'r-demo-01',
        order: 4,
        type: 'tfng',
        prompt: 'The thermal sensors showed that hive temperature varies widely with the weather.',
        answer: 'false',
        explanation:
          '第四段说蜂群把育虫温度维持在一个很窄的区间，「regardless of conditions outside」，题干说随天气大幅波动，正好相反。',
        evidence: {
          paragraphIndex: 4,
          quote: 'the bees held their brood temperature within a very narrow band regardless of conditions outside',
        },
      },
      {
        id: 'r-demo-01-q05',
        testId: 'r-demo-01',
        order: 5,
        type: 'tfng',
        prompt: 'Urban hives produce more honey per colony than rural hives do.',
        answer: 'notgiven',
        explanation:
          '全文没有比较城市与乡村的单箱产蜜量。第二段只提到城市花源多样、农药少，第四段只比较越冬存活率。没有信息就是 NOT GIVEN，不要用常识补。',
        evidence: {
          paragraphIndex: 4,
          quote: 'colonies in the inner city survived winter at noticeably higher rates than those on the agricultural fringe',
        },
      },
      {
        id: 'r-demo-01-q06',
        testId: 'r-demo-01',
        order: 6,
        type: 'mcq',
        prompt: 'According to the passage, why do urban colonies survive winter better?',
        options: [
          { key: 'A', text: 'Cities contain fewer natural predators.' },
          { key: 'B', text: 'The urban heat island reduces the energy needed to keep warm.' },
          { key: 'C', text: 'Urban keepers feed their colonies more sugar.' },
          { key: 'D', text: 'Cities have fewer bee diseases.' },
        ],
        answer: 'B',
        explanation:
          '第二段：「The urban heat island keeps colonies warmer through winter, reducing the energy they must spend keeping the nest at the right temperature.」A、C、D 均未在文中出现。',
        evidence: { paragraphIndex: 2, quote: 'keeps colonies warmer through winter, reducing the energy they must spend' },
      },
      {
        id: 'r-demo-01-q07',
        testId: 'r-demo-01',
        order: 7,
        type: 'mcq',
        prompt: 'What does the author mean by saying that beekeeping has been "mistaken for conservation"?',
        options: [
          { key: 'A', text: 'Beekeeping is a genuine form of conservation and deserves support.' },
          {
            key: 'B',
            text: 'People read the popularity of beekeeping as protecting nature, although it may compete with wild pollinators.',
          },
          { key: 'C', text: 'Conservationists have confused beekeepers with scientists.' },
          { key: 'D', text: 'Beekeeping has replaced conservation in most cities.' },
        ],
        answer: 'B',
        explanation:
          '紧接的一句就是解释：「Keeping honeybees does not protect endangered wild pollinators; it may compete with them.」mistaken 的关键在于「看起来像保护，其实不是」。',
        evidence: {
          paragraphIndex: 3,
          quote: 'Keeping honeybees does not protect endangered wild pollinators; it may compete with them.',
        },
      },
      {
        id: 'r-demo-01-q08',
        testId: 'r-demo-01',
        order: 8,
        type: 'mcq',
        prompt: 'What did the Melbourne study find that was unexpected?',
        options: [
          { key: 'A', text: 'Survival rates were lower in the city centre.' },
          { key: 'B', text: 'Weight scales could predict colony collapse.' },
          { key: 'C', text: 'Brood temperature stayed stable whatever the weather did.' },
          { key: 'D', text: 'Colonies needed less food in winter than in summer.' },
        ],
        answer: 'C',
        explanation:
          '第四段用 less expected 明确标记了「意外发现」：温度维持在窄区间、与外部条件无关，因此作者推断真正的限制是食物。',
        evidence: {
          paragraphIndex: 4,
          quote: 'held their brood temperature within a very narrow band regardless of conditions outside',
        },
      },
      {
        id: 'r-demo-01-q09',
        testId: 'r-demo-01',
        order: 9,
        type: 'mcq',
        prompt: 'Which recommendation does the author make?',
        options: [
          { key: 'A', text: 'Ban urban hives completely.' },
          { key: 'B', text: 'Require a licence in every city.' },
          { key: 'C', text: 'Replace honeybees with wild pollinators.' },
          { key: 'D', text: 'Limit hive density and increase the variety of flowers.' },
        ],
        answer: 'D',
        explanation:
          '最后一段：「not a ban but a limit」，并主张限制每平方公里蜂箱数、增加花源多样性。A 是 ban（被明确否定），B、C 属于过度推断。',
        evidence: { paragraphIndex: 5, quote: 'What follows is not a ban but a limit.' },
      },
      {
        id: 'r-demo-01-q10',
        testId: 'r-demo-01',
        order: 10,
        type: 'gapfill',
        prompt: 'The urban heat island keeps colonies ______ through the winter.',
        answer: 'warm',
        acceptable: ['warm', 'warmer'],
        explanation: '原文：「The urban heat island keeps colonies warmer through winter」。',
        evidence: { paragraphIndex: 2, quote: 'keeps colonies warmer through winter' },
      },
      {
        id: 'r-demo-01-q11',
        testId: 'r-demo-01',
        order: 11,
        type: 'gapfill',
        prompt: 'The Melbourne study collected data with thermal sensors and weight ______.',
        answer: 'scales',
        explanation: '原文：「fitted hives with thermal sensors and weight scales」。',
        evidence: { paragraphIndex: 4, quote: 'thermal sensors and weight scales' },
      },
      {
        id: 'r-demo-01-q12',
        testId: 'r-demo-01',
        order: 12,
        type: 'gapfill',
        prompt: 'Wild bees and hoverflies may lose ______ and pollen to honeybees.',
        answer: 'nectar',
        explanation: '原文：「strip the local supply of nectar and pollen」。',
        evidence: { paragraphIndex: 3, quote: 'strip the local supply of nectar and pollen' },
      },
      {
        id: 'r-demo-01-q13',
        testId: 'r-demo-01',
        order: 13,
        type: 'gapfill',
        prompt: 'Several cities now limit the number of hives per square ______.',
        answer: 'kilometre',
        acceptable: ['kilometre', 'kilometer', 'km'],
        explanation: '原文：「cap the number of hives per square kilometre」。英式拼写优先，kilometer 也接受。',
        evidence: { paragraphIndex: 5, quote: 'cap the number of hives per square kilometre' },
      },
    ],
  },
  {
    test: {
      id: 'r-demo-02',
      subject: 'reading',
      title: 'Why We Forget What We Read',
      subtitle: '屏幕还是纸，真正决定记忆的是别的东西',
      difficulty: 4,
      durationSec: 20 * 60,
      tags: ['education', 'psychology', 'technology'],
      source: 'builtin',
      passage: [
        {
          index: 0,
          text: 'Readers have long suspected that they remember less of what they read on a screen than on paper. For years the evidence was thin and contradictory, and the argument often said more about the arguers than about reading. A recent synthesis of more than fifty studies suggests that the effect is real but small — and, more usefully, that it depends far less on the medium than on what the reader expects to do with the text.',
        },
        {
          index: 1,
          text: 'The dominant explanation is metacognition. When students open a printed book, they tend to assume the material matters and that they will be tested on it; the object itself signals seriousness. On a screen, the same text arrives surrounded by the cues of skimming: notifications, open tabs, the habit of scrolling. Readers therefore allocate less attention, and they notice the loss less, because digital text looks effortless. This is sometimes called the illusion of fluency: the text feels easy because it is legible and fast, not because it has been understood.',
        },
        {
          index: 2,
          text: "A second factor is navigation. Paper provides a stable spatial map. A fact is 'about two-thirds down the left-hand page', and that location becomes a handle for retrieving it later. Digital texts reflow, resize and scroll, removing these landmarks. Tellingly, studies that give readers a fixed, paginated layout on screen find that the paper advantage largely disappears. The medium is not the villain; instability is.",
        },
        {
          index: 3,
          text: 'The most robust finding, however, is not about medium at all. Testing yourself on what you have read produces far larger gains than rereading, and spacing those tests over days beats cramming them into a single session. Both effects are old, reliable and routinely ignored, because rereading feels productive while testing feels uncomfortable. The discomfort is the point: retrieval is effortful, and effort is what consolidates memory.',
        },
        {
          index: 4,
          text: 'Annotation is a similar trap. Highlighting is pleasant and feels like learning, yet studies comparing it with summarising find summarising clearly superior, because it forces selection and reconstruction rather than mere recognition. A page of yellow lines can create the impression of work without producing the kind of retrieval that makes knowledge stick.',
        },
        {
          index: 5,
          text: 'The practical lesson is unglamorous. What matters is intent: reading with a question in mind, pausing to recall the argument without looking, and returning to it after a delay. A reader who does these things on a phone will outperform one who reads passively on paper. The medium shapes attention at the margins; the habits do most of the work.',
        },
      ],
    },
    questions: [
      {
        id: 'r-demo-02-q01',
        testId: 'r-demo-02',
        order: 1,
        type: 'tfng',
        prompt: 'Research proves that reading on a screen always harms comprehension.',
        answer: 'false',
        explanation:
          '第一段说效应「real but small」，且取决于读者打算怎么用这篇文章。always 是绝对化表述，与原文冲突。',
        evidence: {
          paragraphIndex: 0,
          quote: 'the effect is real but small — and, more usefully, that it depends far less on the medium',
        },
      },
      {
        id: 'r-demo-02-q02',
        testId: 'r-demo-02',
        order: 2,
        type: 'tfng',
        prompt: 'On screens, readers often give less attention because of habits associated with the device.',
        answer: 'true',
        explanation:
          '第二段说屏幕上的文本被「the cues of skimming」包围——通知、标签页、滚动习惯——读者因此分配更少的注意力。',
        evidence: {
          paragraphIndex: 1,
          quote: 'the same text arrives surrounded by the cues of skimming',
        },
      },
      {
        id: 'r-demo-02-q03',
        testId: 'r-demo-02',
        order: 3,
        type: 'tfng',
        prompt: 'A fixed, paginated layout on screen removes most of the paper advantage.',
        answer: 'true',
        explanation:
          '第三段：「studies that give readers a fixed, paginated layout on screen find that the paper advantage largely disappears.」largely disappears 对应 removes most。',
        evidence: {
          paragraphIndex: 2,
          quote: 'find that the paper advantage largely disappears',
        },
      },
      {
        id: 'r-demo-02-q04',
        testId: 'r-demo-02',
        order: 4,
        type: 'tfng',
        prompt: 'Highlighting is shown to be as effective as summarising.',
        answer: 'false',
        explanation:
          '第四段：「studies comparing it with summarising find summarising clearly superior」，明确说摘要更好。',
        evidence: {
          paragraphIndex: 4,
          quote: 'find summarising clearly superior',
        },
      },
      {
        id: 'r-demo-02-q05',
        testId: 'r-demo-02',
        order: 5,
        type: 'tfng',
        prompt: 'Spacing tests over several days works better than cramming them into one session.',
        answer: 'true',
        explanation:
          '第三段：「spacing those tests over days beats cramming them into a single session」，与题干一致。',
        evidence: {
          paragraphIndex: 3,
          quote: 'spacing those tests over days beats cramming them into a single session',
        },
      },
      {
        id: 'r-demo-02-q06',
        testId: 'r-demo-02',
        order: 6,
        type: 'mcq',
        prompt: 'What does the "illusion of fluency" refer to?',
        options: [
          { key: 'A', text: 'Digital texts are written in a simpler style.' },
          { key: 'B', text: 'A text feels understood because it is easy and quick to read.' },
          { key: 'C', text: 'Readers believe they read faster than they actually do.' },
          { key: 'D', text: 'Paper texts are harder to understand than digital ones.' },
        ],
        answer: 'B',
        explanation:
          '第二段末句直接定义：「the text feels easy because it is legible and fast, not because it has been understood.」关键是"感觉读懂了"≠"真的读懂了"。',
        evidence: {
          paragraphIndex: 1,
          quote: 'the text feels easy because it is legible and fast, not because it has been understood',
        },
      },
      {
        id: 'r-demo-02-q07',
        testId: 'r-demo-02',
        order: 7,
        type: 'mcq',
        prompt: 'Why does paper help memory, according to the second explanation?',
        options: [
          { key: 'A', text: 'Paper books are more expensive, so readers value them.' },
          { key: 'B', text: 'Printed text is easier to read in bright light.' },
          { key: 'C', text: 'It provides stable spatial landmarks for retrieving information.' },
          { key: 'D', text: 'Paper does not allow readers to skim.' },
        ],
        answer: 'C',
        explanation:
          '第三段把纸的优势归因于「a stable spatial map」，位置本身成为检索线索（handle）；数字文本 reflow 后这些线索消失。',
        evidence: { paragraphIndex: 2, quote: 'Paper provides a stable spatial map.' },
      },
      {
        id: 'r-demo-02-q08',
        testId: 'r-demo-02',
        order: 8,
        type: 'mcq',
        prompt: 'Why do readers prefer rereading to testing themselves?',
        options: [
          { key: 'A', text: 'Rereading feels productive, while testing feels uncomfortable.' },
          { key: 'B', text: 'Rereading takes less time than testing.' },
          { key: 'C', text: 'Testing is not effective for long texts.' },
          { key: 'D', text: 'Teachers rarely recommend testing.' },
        ],
        answer: 'A',
        explanation:
          '第三段：「rereading feels productive while testing feels uncomfortable」——这是人们忽略有效方法的原因，而作者强调"不适感正是要点"。',
        evidence: {
          paragraphIndex: 3,
          quote: 'rereading feels productive while testing feels uncomfortable',
        },
      },
      {
        id: 'r-demo-02-q09',
        testId: 'r-demo-02',
        order: 9,
        type: 'mcq',
        prompt: 'What is the author\'s overall conclusion?',
        options: [
          { key: 'A', text: 'Paper should be preferred for all academic reading.' },
          { key: 'B', text: 'Screens should be avoided until they become more stable.' },
          { key: 'C', text: 'Technology has made reading less effective than before.' },
          { key: 'D', text: 'Reading habits and intent matter more than the medium.' },
        ],
        answer: 'D',
        explanation:
          '最后一段：「The medium shapes attention at the margins; the habits do most of the work.」以及在手机上有意图地读的人会胜过被动读纸的人。',
        evidence: { paragraphIndex: 5, quote: 'The medium shapes attention at the margins; the habits do most of the work.' },
      },
      {
        id: 'r-demo-02-q10',
        testId: 'r-demo-02',
        order: 10,
        type: 'gapfill',
        prompt: 'Paper gives readers a stable ______ map of the text.',
        answer: 'spatial',
        explanation: '原文：「Paper provides a stable spatial map.」',
        evidence: { paragraphIndex: 2, quote: 'Paper provides a stable spatial map' },
      },
      {
        id: 'r-demo-02-q11',
        testId: 'r-demo-02',
        order: 11,
        type: 'gapfill',
        prompt: 'The author says the discomfort of testing is the ______.',
        answer: 'point',
        explanation: '原文：「The discomfort is the point: retrieval is effortful.」',
        evidence: { paragraphIndex: 3, quote: 'The discomfort is the point' },
      },
      {
        id: 'r-demo-02-q12',
        testId: 'r-demo-02',
        order: 12,
        type: 'gapfill',
        prompt: 'Summarising beats highlighting because it forces selection and ______.',
        answer: 'reconstruction',
        explanation: '原文：「it forces selection and reconstruction rather than mere recognition」。',
        evidence: { paragraphIndex: 4, quote: 'forces selection and reconstruction' },
      },
      {
        id: 'r-demo-02-q13',
        testId: 'r-demo-02',
        order: 13,
        type: 'gapfill',
        prompt: 'According to the author, what matters most is the reader\'s ______.',
        answer: 'intent',
        explanation: '原文：「What matters is intent: reading with a question in mind…」',
        evidence: { paragraphIndex: 5, quote: 'What matters is intent' },
      },
    ],
  },
]

export function countBuiltinQuestions(): number {
  return READING_CONTENT.reduce((sum, item) => sum + item.questions.length, 0)
}
