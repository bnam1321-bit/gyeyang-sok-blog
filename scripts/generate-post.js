const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { format } = require('date-fns');
const { SYSTEM_PROMPT, KEYWORDS, CLINIC_INFO } = require('./prompts');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

async function generatePost() {
    console.log('🤖 AI(Gemini) 의사선생님이 글을 쓸 준비를 하고 있습니다...');

    if (!process.env.GOOGLE_API_KEY) {
        console.error('❌ GOOGLE_API_KEY가 없습니다. .env 파일을 확인해주세요.');
        process.exit(1);
    }

    const postsDir = path.join(__dirname, '../content/posts');
    const existingTitles = [];

    if (fs.existsSync(postsDir)) {
        const files = fs.readdirSync(postsDir);
        files.forEach(file => {
            if (file.endsWith('.md')) {
                const content = fs.readFileSync(path.join(postsDir, file), 'utf-8');
                const match = content.match(/title: "(.*)"/);
                if (match) {
                    existingTitles.push(match[1]);
                }
            }
        });
    }

    let topic = "";

    if (process.argv[2]) {
        topic = process.argv[2];
        console.log(`🎯 지정된 주제: [${topic}]`);
    } else {
        try {
            const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });
            const topicPrompt = `
            당신은 내과 병원 블로그 마케터입니다.
            기존에 작성된 블로그 글 제목들은 다음과 같습니다:
            ${JSON.stringify(existingTitles)}
    
            위 주제들과 겹치지 않는 새로운 건강 정보 주제 1가지만 추천해주세요.
            
            🚨 [중요 가이드라인] 소화기 질환(위·대장 내시경) 및 건강검진 주제를 80% 이상 최우선으로 선정하세요:
            - [최우선] 소화기 질환 및 내시경: 위염, 위궤양, 역류성 식도염, 대장 용종, 조기 위암/대장암 예방, 헬리코박터 제균, 장상피화생, 과민성 대장 증후군, 만성 소화불량, 올림푸스 CV-290 정밀 내시경 및 당일 용종 절제술
            - [우선] 건강검진: 국가 5대 암검진, 연령별 맞춤 종합검진, 검진 전 주의사항, 초음파 검진
            - [보조] 만성질환 및 내과 일반: 고혈압, 당뇨병, 고지혈증, 지방간, 갑상선 질환
            - [금지/제한] 뇌 CT, 두통 CT, 심장 CT 등 뇌/심장 CT 단독 주제는 지양하고, 오직 소화기(복부/간/담낭/췌장) 정밀 검사 맥락에서만 필요시 다루세요.

            🚨 절대 사용 금지 키워드: '대학병원', '대학병원급', '대학병원처럼' (의료광고법 위반 소지가 있어 절대 사용해서는 안 됩니다. 대신 '대형병원', '종합병원' 등으로 대체해서 기획하세요.)
            
            출력 형식: 주제만 텍스트로 출력 (예: "헬리코박터균 감염과 위암 예방을 위한 제균 치료 가이드")
            `;

            const result = await model.generateContent(topicPrompt);
            topic = result.response.text().trim().replace(/"/g, '');
            console.log(`💡 AI 추천 주제: [${topic}]`);
        } catch (e) {
            topic = '속 쓰림과 명치 통증, 위내시경이 필요한 순간';
            console.log(`📝 랜덤 선택 주제: [${topic}]`);
        }
    }

    const kstDate = new Date(new Date().getTime() + 9 * 60 * 60 * 1000);
    const today = format(kstDate, 'yyyy-MM-dd');

    let content = "";
    const MAX_RETRIES = 3;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            console.log(`🚀 Gemini 모델로 글 작성 시도 (${attempt}/${MAX_RETRIES})...`);
            const model = genAI.getGenerativeModel({
                model: "gemini-2.5-pro",
                generationConfig: {
                    temperature: 0.7,
                }
            });

            const fullPrompt = `${SYSTEM_PROMPT}

## 입력된 주제
- **주제**: "${topic}"
- **핵심 키워드**: ${KEYWORDS.join(', ')}

## 출력 요구사항

**반드시 다음 Frontmatter로 시작:**
---
title: "(매력적이고 검색 최적화된 제목)"
date: "${today}"
description: "(환자 검색어 기준, 160자 이내, 클리닉명 절대 포함 X)"
tags: ["태그1", "태그2", "태그3"]
author: "인천계양속편한내과"
coverImage: ""
---

**본문 구성:**

## 새로운 글쓰기 패턴 (매우 중요)
- 주제 내용: 실제 진료 현장에서 흔히 관찰되는 환자 사례나 임상 패턴 1~2개를 자연스러운 줄글로 녹여내세요. 단, "[진료 경험에서 본 패턴]" 같은 대괄호 라벨은 본문에 절대 출력하지 마세요.
- 형식: 자유롭게 구성하되 (질문 도입, 사례 도입, 통계 도입, 비교 도입) 중 랜덤으로 하나를 선택하여 시작하세요. 본문 첫 줄에 제목을 반복하는 # H1 헤딩을 넣지 말고 바로 도입 문단이나 ## H2 소제목으로 시작하세요.
- 어조: 의학 정보를 전달하는 객관적이고 중립적인 해설자 톤을 유지하세요. '저희', '저는', '제가' 등 1인칭 화자 표현을 사용하지 마세요.
- 메타 디스크립션: 환자가 실제로 검색할 만한 검색어 기준으로 160자 이내로 작성하고, 클리닉명(병원명)은 절대 포함하지 마세요.
- 볼드 금지: 본문 전체에서 별표 두 개(**) 강조 기호를 일절 사용하지 마세요.
- 글 끝부분 마무리: 글의 마지막에는 진료 가능 항목과 진료 시간(평일 08:30~18:00, 토요일 08:30~13:00)을 자연스럽게 안내하여 신뢰도를 높이세요.


## 주의사항
- 본문은 반드시 3,000자 이상 작성할 것 (핵심 정보를 충분히 포함)

${CLINIC_INFO}

---

> 💡 진료 안내 및 주의사항  
> 본 게시물은 의료법 제56조 1항을 준수하여 의료 정보 제공 목적으로 작성되었습니다.  
> 제공된 의학 정보는 환자의 상태 및 체질에 따라 진료 결과가 다를 수 있으며, 부작용이 발생할 수 있으므로 시술 전 반드시 담당 의사와 충분한 상담을 진행하시기 바랍니다.
`;

            const result = await model.generateContent(fullPrompt);
            content = result.response.text();
            console.log("✨ 작성 성공!");
            break;

        } catch (apiError) {
            console.error(`❌ 오류 (시도 ${attempt}/${MAX_RETRIES}):`, apiError.message);
            if (attempt < MAX_RETRIES) {
                await new Promise(resolve => setTimeout(resolve, attempt * 2000));
            }
        }
    }

    if (!content) {
        console.error('📋 모든 재시도 실패.');
        return;
    }

    // 자동 후처리: 코드펜스 제거, 중복 H1 제거, ** 볼드 제거, 금지어·진료시간 보정
    content = sanitizeGeneratedPost(content, today);

    let slug = "";
    try {
        const slugModel = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });
        const slugResult = await slugModel.generateContent(`블로그 글 제목: "${topic}"\n\n위 제목에서 핵심 키워드 2~4개만 뽑아 영문 URL slug를 만들어주세요.\n규칙: 소문자, 하이픈(-) 구분, 최대 50자, slug만 출력.\n예시: fatty-liver-prevention-guide`);
        slug = slugResult.response.text().trim().toLowerCase().replace(/[^a-z0-9-]/g, '').substring(0, 60);
    } catch (e) {
        slug = Math.random().toString(36).substring(7);
    }

    const filename = `${today}-${slug}.md`;
    if (!fs.existsSync(postsDir)) fs.mkdirSync(postsDir, { recursive: true });

    fs.writeFileSync(path.join(postsDir, filename), content);
    console.log(`✅ 글 작성 완료: content/posts/${filename}`);
}

function sanitizeGeneratedPost(rawContent, today) {
    let text = rawContent.trim();

    // Remove wrapping ```markdown ... ``` if present
    text = text.replace(/^```(?:markdown|md)?\r?\n/i, '').replace(/\r?\n```$/i, '').trim();

    const fmMatch = text.match(/^(---\r?\n[\s\S]*?\r?\n---)(\r?\n[\s\S]*)$/);
    if (!fmMatch) {
        return text.replace(/\*\*/g, '');
    }

    let frontmatter = fmMatch[1];
    let body = fmMatch[2];

    // Enforce exact date
    frontmatter = frontmatter.replace(/^date:\s*["']?[^"'\r\n]+["']?/m, `date: "${today}"`);

    // Remove duplicate H1 right after frontmatter
    body = body.replace(/^\s*#\s+[^\r\n]+\r?\n+/, '\n\n');

    // Remove leaked prompt labels
    body = body.replace(/^>?\s*\*?\*?\[진료 경험에서 본 패턴\]\*?\*?\s*\r?\n/gm, '');

    // Remove AI bold markers (**)
    body = body.replace(/\*\*/g, '');

    // Filter medical-ad forbidden keywords & common typos/hours
    const cleanText = (str) => str
        .replace(/대학병원급에서/g, '종합병원 등에서')
        .replace(/대학병원급/g, '최상위')
        .replace(/대학병원\s+등\s+상급\s+의료기관/g, '종합병원 등 상급 의료기관')
        .replace(/대학병원\s+대기\s+없이/g, '대형병원 대기 없이')
        .replace(/대학병원/g, '종합병원')
        .replace(/의료진가/g, '의료진이')
        .replace(/의료진는/g, '의료진은')
        .replace(/(평일[^:\n]*:\s*)08:00/g, '$108:30')
        .replace(/(토요일[^:\n]*:\s*)08:00/g, '$108:30');

    frontmatter = cleanText(frontmatter);
    body = cleanText(body);

    // Ensure disclaimer is present
    if (!body.includes('의료법 제56조')) {
        body = body.trimEnd() + `\n\n---\n\n> 💡 진료 안내 및 주의사항  \n> 본 게시물은 의료법 제56조 1항을 준수하여 의료 정보 제공 목적으로 작성되었습니다.  \n> 제공된 의학 정보는 환자의 상태 및 체질에 따라 진료 결과가 다를 수 있으며, 부작용이 발생할 수 있으므로 시술 전 반드시 담당 의사와 충분한 상담을 진행하시기 바랍니다.\n`;
    }

    return frontmatter + body;
}

generatePost();
