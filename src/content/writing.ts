import type { WritingPrompt } from '@/lib/types'

/**
 * 内置写作题库：Task 2 议论文 4 题 + Task 1 图表/流程 2 题。
 * 题目为项目原创改写示例，思路提示仅作结构参考，不是范文。
 */
export const WRITING_PROMPTS: WritingPrompt[] = [
  {
    id: 'w-t2-01',
    task: 2,
    title: '大学教育是否应免费',
    prompt:
      'Some people believe that university education should be free for all students, regardless of their family income. To what extent do you agree or disagree?',
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      '开头改写题目并明确立场（完全同意 / 部分同意 / 反对）',
      '主体段 1：教育公平与阶层流动，举例说明家庭背景的影响',
      '主体段 2：财政可持续性与教育质量，回应“谁买单”',
      '结尾让步后重申立场，避免引入新观点',
    ],
  },
  {
    id: 'w-t2-02',
    task: 2,
    title: '环保靠个人还是政府与企业',
    prompt:
      'Some people think that individual actions can do little to improve the environment, and that only governments and large companies can make a real difference. Discuss both views and give your own opinion.',
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      '两边观点都要充分展开，各用一段',
      '个人视角：消费选择、出行方式、社区行动（注意不要夸大个人作用）',
      '政府与企业视角：立法、补贴、产业标准、规模效应',
      '自己的立场建议落在“二者互补，但制度性力量更关键”一类可论证的观点上',
    ],
  },
  {
    id: 'w-t2-03',
    task: 2,
    title: '人工智能进入职场利大于弊吗',
    prompt:
      'Artificial intelligence is increasingly used in the workplace, from customer service to medical diagnosis. Do the advantages of this trend outweigh the disadvantages?',
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      '明确“利大于弊 / 弊大于利”的总体判断',
      '优势段：效率、准确率、危险岗位替代，用具体行业举例',
      '劣势段：岗位消失、责任归属、对低技能劳动者的冲击',
      '结论回到“如何管理风险”，展示批判性而不是简单站队',
    ],
  },
  {
    id: 'w-t2-04',
    task: 2,
    title: '人口老龄化：机遇还是负担',
    prompt:
      'In many countries, people are living longer than ever before. Some people regard this as a benefit to society, while others believe it creates serious problems. Discuss both views and give your own opinion.',
    minWords: 250,
    recommendedMinutes: 40,
    tips: [
      '“benefit”：经验资本、银发经济、代际支持',
      '“problems”：养老金压力、医疗支出、劳动力短缺',
      '可以有条件地支持一方，例如“寿命延长本身是成就，问题在于制度是否跟上”',
      '注意使用数据类表达时不要编造精确数字',
    ],
  },
  {
    id: 'w-t1-01',
    task: 1,
    title: 'Task 1 · 四国家庭网络接入率',
    prompt:
      'The chart below shows the percentage of households with internet access in four countries between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    minWords: 150,
    recommendedMinutes: 20,
    tips: [
      '第一段改写题目，不抄原句',
      '第二段 overview：总体上升 + 国家间差距缩小（不要罗列所有数字）',
      '主体段按“起点—终点—变化幅度”分组比较，挑关键数据',
      '不要写原因分析或个人观点（Task 1 不需要）',
    ],
  },
  {
    id: 'w-t1-02',
    task: 1,
    title: 'Task 1 · 再生纸生产流程',
    prompt:
      'The diagram shows the process by which recycled paper is made from waste paper. Summarise the information by selecting and reporting the main features.',
    minWords: 150,
    recommendedMinutes: 20,
    tips: [
      '用一般现在时被动语态描述流程（is collected, is pulped…）',
      'overview 点明阶段数与首尾（从废纸到成品纸）',
      '按阶段顺序组织，每句交代“输入—处理—输出”',
      '使用 first / next / after that / finally 等衔接，但不要机械堆砌',
    ],
  },
]

export function findWritingPrompt(id: string): WritingPrompt | undefined {
  return WRITING_PROMPTS.find((prompt) => prompt.id === id)
}
