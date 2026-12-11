import type { SpeakingTopic } from '@/lib/types'

/**
 * 内置口语题库：Part 1 日常话题、Part 2 个人陈述卡、Part 3 深入讨论。
 * 题目为项目原创示例，可离线使用；录音只在本页内回放，不上传。
 */
export const SPEAKING_TOPICS: SpeakingTopic[] = [
  /* ---------------- Part 1 ---------------- */
  {
    id: 's-p1-home',
    part: 'part1',
    title: 'Home & Accommodation',
    intro: 'Part 1 通常 4–5 分钟，回答保持 2–3 句，先给结论再补一个细节。',
    questions: [
      'Do you live in a house or an apartment?',
      'What do you like most about your home?',
      'Is there anything you would like to change about it?',
      'Do you prefer living alone or with other people?',
    ],
  },
  {
    id: 's-p1-study',
    part: 'part1',
    title: 'Work & Study',
    intro: '注意时态：现在的工作/学习用一般现在时，过去的经历用一般过去时。',
    questions: [
      'Are you working or studying at the moment?',
      'Why did you choose this subject or job?',
      'What is the most difficult part of it?',
      'What would you like to do in the future?',
    ],
  },
  {
    id: 's-p1-hobbies',
    part: 'part1',
    title: 'Hobbies & Free Time',
    intro: '准备 2 个可复用的爱好故事，几乎所有 Part 1 都能挂上去。',
    questions: [
      'What do you usually do in your free time?',
      'Have you picked up any new hobbies recently?',
      'Do you prefer indoor or outdoor activities?',
      'Is there a hobby you would like to try?',
    ],
  },
  {
    id: 's-p1-food',
    part: 'part1',
    title: 'Food & Cooking',
    intro: '用具体名词和动词（steam, stir-fry, mild, spicy）代替 good / delicious。',
    questions: [
      'What kind of food do you like?',
      'Do you enjoy cooking?',
      'Are there any foods you dislike?',
      'Do people in your country eat out often?',
    ],
  },
  {
    id: 's-p1-tech',
    part: 'part1',
    title: 'Technology & Internet',
    intro: '回答不要只停留在“方便”，补一个具体使用场景或小困扰。',
    questions: [
      'How often do you use the internet?',
      'What do you mainly use your phone for?',
      'Do you think people spend too much time online?',
      'Is there an app you could not live without?',
    ],
  },

  /* ---------------- Part 2 ---------------- */
  {
    id: 's-p2-person',
    part: 'part2',
    title: 'Describe a person who inspires you',
    intro: 'Part 2 有 1 分钟准备、2 分钟陈述；按“是谁—怎么认识—为什么激励你—对你的影响”展开。',
    questions: [],
    cueCard: {
      topic: 'Describe a person who has inspired you.',
      points: [
        'who this person is',
        'how you know about them',
        'what they have done that inspires you',
        'and explain how they have influenced you',
      ],
      prepSec: 60,
      speakSec: 120,
    },
  },
  {
    id: 's-p2-place',
    part: 'part2',
    title: 'Describe a place you like to visit',
    intro: '地点题多用感官细节：声音、气味、光线、人流，比形容词更有画面感。',
    questions: [],
    cueCard: {
      topic: 'Describe a place you enjoy visiting.',
      points: [
        'where it is',
        'how often you go there',
        'what you do there',
        'and explain why you like it',
      ],
      prepSec: 60,
      speakSec: 120,
    },
  },
  {
    id: 's-p2-skill',
    part: 'part2',
    title: 'Describe a skill you would like to learn',
    intro: '把“想学”讲成一个小计划：为什么想学、打算怎么学、预计难在哪。',
    questions: [],
    cueCard: {
      topic: 'Describe a skill you would like to learn.',
      points: [
        'what the skill is',
        'why you want to learn it',
        'how you would learn it',
        'and explain how it might change your life',
      ],
      prepSec: 60,
      speakSec: 120,
    },
  },
  {
    id: 's-p2-journey',
    part: 'part2',
    title: 'Describe a memorable journey',
    intro: '旅行题用时间线讲：出发前、途中、意外、回程感受，避免流水账。',
    questions: [],
    cueCard: {
      topic: 'Describe a journey you remember well.',
      points: [
        'where you went',
        'who you travelled with',
        'what happened during the journey',
        'and explain why you still remember it',
      ],
      prepSec: 60,
      speakSec: 120,
    },
  },
  {
    id: 's-p2-decision',
    part: 'part2',
    title: 'Describe an important decision you made',
    intro: '决策题要讲取舍：当时有哪些选项、顾虑是什么、结果如何。',
    questions: [],
    cueCard: {
      topic: 'Describe an important decision you have made.',
      points: [
        'what the decision was',
        'when you made it',
        'what alternatives you considered',
        'and explain why it was important',
      ],
      prepSec: 60,
      speakSec: 120,
    },
  },
  {
    id: 's-p2-tech',
    part: 'part2',
    title: 'Describe a piece of technology you use daily',
    intro: '科技题别只夸功能，讲一个“没有它会怎样”的反事实，会更自然。',
    questions: [],
    cueCard: {
      topic: 'Describe a piece of technology you use every day.',
      points: [
        'what it is',
        'when you started using it',
        'what you use it for',
        'and explain why it is important to you',
      ],
      prepSec: 60,
      speakSec: 120,
    },
  },

  /* ---------------- Part 3 ---------------- */
  {
    id: 's-p3-education',
    part: 'part3',
    title: 'Education & Society',
    intro: 'Part 3 需要“观点 + 理由 + 例子”三层；允许不确定，用 I suppose / it depends 引出条件。',
    questions: [
      'Should university education be free for everyone?',
      'What skills should schools teach beyond academic subjects?',
      'How has technology changed the way people learn?',
      'Do you think exams are a fair way to assess students?',
    ],
  },
  {
    id: 's-p3-environment',
    part: 'part3',
    title: 'Environment & Cities',
    intro: '环境类问题常需要区分“个人 / 企业 / 政府”三层责任。',
    questions: [
      'Who should be mainly responsible for protecting the environment?',
      'What can cities do to become more sustainable?',
      'Why do some people ignore environmental problems?',
      'Is economic growth always in conflict with environmental protection?',
    ],
  },
  {
    id: 's-p3-work',
    part: 'part3',
    title: 'Work & Career',
    intro: '职业类问题多用比较结构：compared with…, whereas…, the main difference is…',
    questions: [
      'Why do some people change careers later in life?',
      'Is it better to work for a large company or a small one?',
      'How important is job satisfaction compared with salary?',
      'Will remote work become the norm in the future?',
    ],
  },
  {
    id: 's-p3-technology',
    part: 'part3',
    title: 'Technology & Privacy',
    intro: '科技与隐私题容易两极分化，给出“取决于使用方式”的中间立场更容易展开。',
    questions: [
      'How has artificial intelligence changed everyday life?',
      'Do people care enough about their online privacy?',
      'Should governments regulate social media companies?',
      'What are the risks of relying too much on technology?',
    ],
  },
  {
    id: 's-p3-travel',
    part: 'part3',
    title: 'Travel & Culture',
    intro: '文化类问题可用“tourists bring money but may damage local culture”这类双面结构。',
    questions: [
      'Why do people want to travel to other countries?',
      'What impact does tourism have on local cultures?',
      'Is it better to travel alone or with others?',
      'How can travellers behave more responsibly?',
    ],
  },
]

export function findSpeakingTopic(id: string): SpeakingTopic | undefined {
  return SPEAKING_TOPICS.find((topic) => topic.id === id)
}

export function speakingTopicsByPart(): Record<'part1' | 'part2' | 'part3', SpeakingTopic[]> {
  return {
    part1: SPEAKING_TOPICS.filter((topic) => topic.part === 'part1'),
    part2: SPEAKING_TOPICS.filter((topic) => topic.part === 'part2'),
    part3: SPEAKING_TOPICS.filter((topic) => topic.part === 'part3'),
  }
}
