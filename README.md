<p align="center">
  <img src="./asset/brand/logo-horizontal-1600.png" alt="NEXUS 공식 로고" width="680">
</p>

<h1 align="center">NEXUS</h1>
<p align="center"><strong>개복디 넥서스 · 유닛도감 / 체크리스트 / 빌더 / 명예의 전당</strong></p>
<p align="center"><sub>by VAERON · 현재 버전 NEXUS-V1.19</sub></p>
<p align="center"><a href="https://nxsweb.github.io/site/"><strong>웹사이트 바로가기</strong></a> · <a href="./RELEASE_NOTES.md">릴리즈노트</a></p>

---

## 프로젝트 소개

**NEXUS**는 개복디의 유닛 정보 탐색, 조합 진행 관리, 특성 투자 및 전투 수치 분석을 한곳에서 제공하는 통합 웹 도구입니다. 유닛도감·체크리스트·빌더를 하나의 화면에서 전환하고, PC 빌더의 명예의 전당에서 계산 기록을 공개·조회할 수 있습니다. 일반 사용자는 별도 계정 로그인 없이 사용할 수 있습니다.

| 구성 | 핵심 기능 |
| --- | --- |
| **넥서스** | 유닛도감, 검색·즐겨찾기, 나의 조합, 필요 재료, 체크리스트 |
| **빌더** | 전투 조건, 룬·버프, 승단 점수, 특성 투자, 최적화, DPS 분석, 쥬얼, 프리셋 |
| **명예의 전당** | 공개 기록, 그룹·상세 검색, 내 기록, 저장 프리셋 기반 등록·통계 비교 |
| **공통** | 독립창, 반응형 화면, 로컬 데이터 저장, 프리셋·소유권 백업 |

아래 스크린샷은 **NEXUS-V1.19** 원본 HTML·CSS·JS를 Chromium에서 실행한 화면입니다. 네트워크 대신 로컬 리소스와 대체 폰트를 사용했으며, 명예의 전당은 모의 API의 가상 기록과 예시 프리셋으로 촬영했습니다. 예시 계산 결과는 실제 클리어 기록이 아니며 입력 조건에 따라 달라집니다. 이미지를 클릭하면 원본 크기로 볼 수 있습니다.

## 넥서스

### 유닛도감 및 나의 조합

![넥서스 유닛도감 및 선택 유닛과 필요 재료가 표시된 전체 실행 화면](./asset/readme/nexus-overview.webp)

종족별(테바·테메·토바·토메·저그·중립·혼종) 유닛 목록에서 조합 조건, 정수 소모량 및 유닛 정보를 확인합니다. 목표 유닛을 선택하면 나의 조합과 필요 재료에 반영됩니다. 검색, 즐겨찾기, 유닛 정보 복사를 지원합니다.

<table>
  <tr><th>유닛 카드</th><th>나의 조합 · 필요 재료</th></tr>
  <tr>
    <td align="center" valign="top"><a href="./asset/readme/unit-encyclopedia.webp"><img src="./asset/readme/unit-encyclopedia.webp" width="100%" alt="비밀 작전 노바 유닛 카드와 조합 조건"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/material-board.webp"><img src="./asset/readme/material-board.webp" width="100%" alt="선택 유닛의 정수 합계와 필요 재료"></a></td>
  </tr>
</table>

### 체크리스트

![선택 유닛과 재료 진행 상태를 관리하는 체크리스트 실행 화면](./asset/readme/checklist.webp)

목표 유닛의 조합 재료를 확인하고 진행 상태를 체크합니다. 선택·보류·완료 상태를 관리하여 조합 목표를 이어서 진행할 수 있습니다.

## 빌더

### 전체 실행 화면

![기본 설정, 특성 유틸 관리 및 분석 보드가 표시된 빌더 전체 실행 화면](./asset/readme/builder-overview.webp)

기본 설정, 특성 유틸 관리, 분석 보드를 통해 보유 재화와 전투 조건을 설정하고 투자 결과 및 DPS를 확인합니다. PC에서는 주요 영역을 함께 보고 좁은 화면에서는 탭으로 전환합니다.

### 기본 설정 · 룬과 버프

<table>
  <tr><th>기본 정보</th><th>룬과 버프</th></tr>
  <tr>
    <td align="center" valign="top"><a href="./asset/readme/basic-info.webp"><img src="./asset/readme/basic-info.webp" width="100%" alt="보유 재화 및 목표 전투 설정"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/rune-buff.webp"><img src="./asset/readme/rune-buff.webp" width="100%" alt="룬 옵션, 인첸트, 에디셔널, 월별 룬과 선택 버프 설정"></a></td>
  </tr>
</table>

- SP·XP·BXP·RP 및 심연의혼 등 보유 재화와 사용량·잔여량을 확인합니다.
- 개인전·협동전, 난이도, 고행, 라운드, 도전의 탑·행성탐사 등 목표 조건을 설정합니다.
- 명예 모드는 개인전 Practice~The Final의 14개 난이도에서만 사용할 수 있습니다. Hall Of Fame·Abyss road·Deep Abyss·협동전·도전의 탑·행성탐사는 OFF로 고정됩니다. ON 전환 시 `B · 0 고행`으로 시작하며 `B · 0 고행`, `A · 10 고행`, `S · 17 고행`, `X · 19 고행`, `XD · 20 고행` 중 난이도에서 허용되는 단계만 선택합니다. OFF 상태는 기존 고행 범위를 사용합니다.
- 기본 정보와 분석 보드는 `개인전 (일반)` 또는 `개인전 (명예)`로 표시합니다. 명예 모드는 프리셋 저장·복원·백업에 포함되며 명예 설정이 없는 구형 프리셋과 지원하지 않는 조건의 명예 ON 프리셋은 OFF로 정규화됩니다. 계산 공식은 유지합니다.
- 룬 스텟, 인첸트 레벨, 월별 룬, 나눔 유저 및 강화 효과를 선택하고 유닛·꽃 버프를 반영합니다.

<details>
<summary><strong>에디셔널 설정 화면 보기</strong></summary>

![메인룬 연동 및 에디셔널 룬 설정 모달](./asset/readme/additional-rune.webp)

메인룬 연동값과 각 에디셔널 룬의 설정 및 계산 결과를 확인합니다. 모바일은 한 슬롯씩 10페이지, 태블릿은 두 슬롯씩 5페이지로 좌우 스와이프하거나 이동 버튼을 사용할 수 있습니다.

</details>

### 더제로 전당

<table>
  <tr><th>승단 설정</th><th>승단 정보</th></tr>
  <tr>
    <td align="center" valign="top"><a href="./asset/readme/the-zero.webp"><img src="./asset/readme/the-zero.webp" width="100%" alt="더제로 현재 및 목표 승단 점수"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/rank-info.webp"><img src="./asset/readme/rank-info.webp" width="100%" alt="승단 혜택 및 고행과 도전의 탑 점수 기준"></a></td>
  </tr>
</table>

난이도별 일반·명예 고행 및 도전의 탑 현재값과 목표값을 설정합니다. 현재 점수, 목표 추가 점수, 목표 승단 결과를 확인하며 승단 정보 탭에서 혜택과 점수 기준을 조회할 수 있습니다.

### 특성 투자 및 최적화

<table>
  <tr><th>특성 유틸 목록</th><th>제한 최적화</th></tr>
  <tr>
    <td align="center" valign="top"><a href="./asset/readme/traits.webp"><img src="./asset/readme/traits.webp" width="100%" alt="루키부터 심연특성까지 투자량과 마스터 상태"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/optimization.webp"><img src="./asset/readme/optimization.webp" width="100%" alt="투자 제한, 특성 최적화와 유틸 마스터"></a></td>
  </tr>
</table>

보유 재화 범위에서 구간별 특성 투자량과 마스터 상태를 관리합니다. 공격속도·크리 확률 등의 제한 조건을 설정하고, 루키부터 선택한 종료 구간까지 특성 최적화 및 유틸 마스터를 실행할 수 있습니다. **최적화 안내**에서 모드 비교 및 자동 투자 제외 조건을 확인합니다.

<details>
<summary><strong>개별 특성 투자 화면 보기</strong></summary>

<p align="center"><a href="./asset/readme/trait-investment.webp"><img src="./asset/readme/trait-investment.webp" alt="루키 구간의 개별 특성 투자 조작부" width="560"></a></p>

구간을 펼쳐 개별 투자량을 입력하거나 증감·최대값·마스터 조작부를 사용할 수 있습니다.

</details>

### 버스 기사 · 성소 스킬

<p align="center"><a href="./asset/readme/bus-sanctuary.webp"><img src="./asset/readme/bus-sanctuary.webp" alt="협동전 2인·3인 버스 기준 계산과 성소 스킬 피해량" width="560"></a></p>

협동전 2인·3인 버스 기사 단계별 수치와 성소 스킬 피해량을 계산합니다. 더블스페, 모드, 라운드를 설정하여 마법공격력과 데미지 감소율 및 스킬별 결과를 확인할 수 있습니다.

### 분석 보드 · 유닛 편성

<table>
  <tr><th>스펙 보드</th><th>유닛 보드</th></tr>
  <tr>
    <td align="center" valign="top"><a href="./asset/readme/spec-board.webp"><img src="./asset/readme/spec-board.webp" width="100%" alt="스펙 DPS와 표기·실기 스텟 비교"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/unit-board.webp"><img src="./asset/readme/unit-board.webp" width="100%" alt="유닛 DPS, 클리어 기대값과 편성 슬롯"></a></td>
  </tr>
</table>

- 스펙 DPS, 표기·실기 스텟, 유닛 DPS, 클리어 기준·기대값·달성률을 확인합니다.
- **설정 정보** 탭에서 유닛 편성 및 성소 타이밍의 확정 정보표를 확인합니다.
- 유닛 편성 및 성소 타이밍에서 각각 최대 10개 슬롯을 관리합니다. 슬롯 본문을 눌러 상세 설정을 열고 **설정 완료**로 확정합니다. 취소하면 미확정 입력은 저장되지 않습니다.
- 유닛 상세 설정에서 종족(전체·테바·테메·토바·토메·저그·중립·혼종)을 선택하여 유닛명 목록을 좁힐 수 있습니다. 목록은 상단의 등급별 색상 헤더와 전체 너비의 유닛명으로 구분되며, 특정 종족을 선택하면 종족 표기를 생략합니다. 종족만 변경하면 현재 유닛과 설정값은 유지됩니다. 행성탐사에서는 한국시간 기준 현재 월과 자동 선택된 행성(코랄·아이어·제루스)을 표시하고 행성 선택을 잠급니다. 유닛 목록에는 기존 행성별 사용 조건을 충족하는 유닛만 표시합니다. 빌더의 Select 버튼과 펼쳐진 목록은 마우스 Hover로 강조됩니다.
- 유닛 카드의 슬롯 확장 ON 버튼으로 추가 유닛 정보를 펼치거나 접습니다.

<details>
<summary><strong>성소 타이밍 화면 보기</strong></summary>

<p align="center"><a href="./asset/readme/sanctuary-timing.webp"><img src="./asset/readme/sanctuary-timing.webp" alt="성소 라운드 구간과 스킬별 사용 횟수" width="560"></a></p>

시작·종료 구간과 성소 스킬별 사용 횟수를 기록합니다. **사용 방법**에서 안내를 확인하며, 슬롯 카드의 X 버튼으로 개별 슬롯을 삭제합니다.

</details>

### 쥬얼 설정 · DPS표

<table>
  <tr><th>쥬얼 목록</th><th>쥬얼 상세 설정</th></tr>
  <tr>
    <td align="center" valign="top"><a href="./asset/readme/jewel-settings.webp"><img src="./asset/readme/jewel-settings.webp" width="100%" alt="쥬얼 설정 목록"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/jewel-detail.webp"><img src="./asset/readme/jewel-detail.webp" width="100%" alt="쥬얼 전설·신화 능력과 최종 옵션"></a></td>
  </tr>
</table>

쥬얼 수치 및 신화 여부를 설정하고 최종 옵션을 확인합니다. 수치 입력에 따라 활성화·비활성화 목록이 분류되며, 미입력 상태에서는 신화 여부만 Y로 선택해도 비활성화 상태를 유지합니다.

분석 보드 헤더의 **DPS표**에서 개인전·협동전·층수 조건별 DPS 비교값을 확인합니다.

![DPS 비교표 실행 화면](./asset/readme/dps-table.webp)

### 프리셋 관리

<p align="center"><a href="./asset/readme/preset-manager.webp"><img src="./asset/readme/preset-manager.webp" alt="프리셋 저장·적용 및 상단 3개·하단 2개 관리 버튼" width="420"></a></p>

글로벌 헤더 우측의 **프리셋** 버튼으로 설정을 관리합니다. 저장·적용·되돌리기와 가져오기·업데이트·백업을 지원하며 관리 영역은 상단 3개(가져오기·업데이트·백업), 하단 2개(초기화·제작자 문의) 버튼으로 구성됩니다. 공개 기록 등록은 명예의 전당에서 실행합니다.

| 기능 | 사용 방법 |
| --- | --- |
| 저장·적용 | 이름을 입력해 저장하고 목록에서 선택하여 적용 |
| 업데이트·되돌리기 | 변경사항을 저장된 설정에 반영하거나 이전 설정 복원 |
| 가져오기·백업 | 프리셋·공통 설정과 내 기록 소유권을 `.txt` 백업 파일로 보관·복원 |
| 초기화 | 관리창 하단 초기화 버튼에서 확인 후 실행 (내 기록 소유권은 유지) |
| 제작자 문의 | 관리창의 제작자 문의 버튼에서 실행 |

<details>
<summary><strong>프리셋 상태 표시 및 백업·최신화 안내</strong></summary>

<p align="center"><a href="./asset/readme/preset-backup.webp"><img src="./asset/readme/preset-backup.webp" alt="프리셋 최신화 검토 및 백업 파일 설정" width="600"></a></p>

- 헤더 프리셋 버튼과 관리창의 상태 심볼·문구·관리 버튼 색상으로 적용 여부와 변경사항을 확인합니다. 미적용 상태로 빌더에 진입하면 관리창이 자동으로 열리며 닫을 수 있습니다. 독립창에서는 자동으로 열리지 않습니다.
- 변경 감지 시 적용 버튼이 되돌리기로 전환되며, 최신화 필요 상태는 금색 느낌표와 발광 효과로 안내합니다.
- 정상 프리셋 파일은 가져오기 시 전체 교체 후 관리창을 닫습니다. 구형 파일이나 공통 설정 충돌처럼 검토가 필요한 경우 최신화 검토 화면을 표시합니다.
- 검토 화면에서는 공통 설정과 프리셋별 설정의 기존값 및 변경값을 확인할 수 있습니다. 백업 파일 생성·기존 데이터 교체 안내 및 파일명을 확인한 후 실행합니다.
- 프리셋 관리 버전 **4**부터 명예의 전당 소유권 백업을 최신화 시스템에 연동합니다. 관리 버전 3 이하의 저장 데이터 및 백업은 최신화 검토를 거쳐 자동 백업할 수 있습니다. 웹 버전과 프리셋 관리 버전은 별도로 관리합니다.
- 전체 백업에 내 기록 소유권이 포함될 수 있습니다. 소유권 정보가 없는 구형 파일을 가져와도 현재 소유권은 유지되며, 다른 소유권을 가져올 때는 확인 후 교체합니다. 잘못된 소유권 데이터는 가져오지 않습니다.
- **소유권이 포함된 백업 파일은 타인에게 공유하거나 공개 저장소에 올리지 마세요.** 제작자 암호 및 인증 토큰은 백업 대상이 아닙니다. 프리셋이 1개 이상 저장되어 있어야 백업할 수 있습니다.

</details>

## 독립창 및 반응형 지원

PC 상단의 독립창 메뉴에서 넥서스 필요 재료, 빌더 분석 보드, 특성 유틸 관리, 두 빌더 영역 또는 넥서스와 빌더 전체를 별도 실행할 수 있습니다. PC 공통 헤더의 글자 크기 조절과 태블릿·모바일 반응형 레이아웃도 지원합니다.

<table>
  <tr><th>독립창 · 특성 유틸 및 분석 보드</th><th>태블릿</th><th>모바일</th></tr>
  <tr>
    <td align="center" valign="top"><a href="./asset/readme/independent-window.webp"><img src="./asset/readme/independent-window.webp" width="100%" alt="빌더 특성 유틸 및 분석 보드 독립창 실행 화면"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/tablet.webp"><img src="./asset/readme/tablet.webp" width="100%" alt="1024×768 태블릿 기본 설정 화면"></a></td>
    <td align="center" valign="top"><a href="./asset/readme/mobile.webp"><img src="./asset/readme/mobile.webp" width="100%" alt="390×844 모바일 기본 설정 화면"></a></td>
  </tr>
</table>

<sub>태블릿과 모바일 이미지는 Chromium 뷰포트 및 터치 환경을 이용한 에뮬레이션 화면입니다.</sub>

### 화면 복원 및 데이터 보관

| 종료 전 사용 화면 | 다음 접속 시 시작 화면 |
| --- | --- |
| 유닛도감 | 유닛도감 |
| 체크리스트 | 유닛도감 |
| 빌더 | 빌더 |

사용자 설정, 즐겨찾기, 프리셋 및 내 기록 소유권은 현재 브라우저의 `localStorage`에 보관됩니다. 다른 기기 또는 변경된 도메인으로 자동 동기화되지 않으며, 시크릿 모드 종료 또는 브라우저 데이터 삭제 시 저장 내용이 사라질 수 있습니다. 프리셋·공통 설정·내 기록 소유권은 전체 백업 기능으로 별도 보관할 수 있습니다. 넥서스의 즐겨찾기·체크리스트와 제작자 인증 세션은 이 백업 대상이 아닙니다.

## 명예의 전당

PC 빌더 상단의 **명예의 전당** 버튼에서 공개 기록을 탐색하고 저장 프리셋의 계산 결과를 등록합니다. GH와 CW는 동일한 Cloudflare Worker API와 D1을 사용하므로 공개 기록은 두 사이트에서 조회할 수 있습니다. 태블릿·모바일에서는 명예의 전당 버튼이 표시되지 않습니다.

### 전체 기록 · 그룹 및 상세 검색

![전체 기록과 등급별 기록 카드](./asset/readme/hall-overview.webp)

| 분류 | 검색 범위 |
| --- | --- |
| 전체 기록 | 모든 공개 기록 |
| 개인전 | 일반·명예 |
| 협동전 | 3인 기록 |
| 도전의 탑 | 층수 기록 |
| 행성탐사 | 코랄·아이어·제루스 |
| 내 기록 | 현재 브라우저에 저장된 소유권으로 등록한 기록 |

![게임 모드 및 전투 조건별 상세 검색](./asset/readme/hall-search.webp)

그룹 검색의 개인전 일반·협동전은 전체/일반/유물 전투 모드로 좁힐 수 있습니다. 플레이어명 검색을 지원하며, 우측 상세 검색에서 게임 모드·명예 모드·스피드 모드·전투 모드·난이도·고행 단계·라운드 또는 층수를 지정합니다. 라운드는 1~300, 도전의 탑은 1~90층, 행성탐사는 1~100층으로 자동 보정하며 빈 입력은 전체를 검색합니다. 클래식/이터널은 난이도로 자동 분류됩니다. 목록에서 카드의 모드·난이도·등급·라운드/층수·플레이어명을 확인하고 카드 선택으로 상세 기록을 엽니다. 추가 기록이 있으면 더 보기로 조회합니다.

### 상세 기록

![기록 카드와 클리어 수치·룬 정보·빌드 설정의 상세 조회](./asset/readme/hall-detail.webp)

클리어 기준·기대값·달성률과 DPS, 빌드 설정, 재화 현황, 효과·버프, 유닛 편성 및 성소 정보를 기록 조건에 따라 확인합니다.

### 기록 업로드

![플레이어명·저장 프리셋 선택 및 기록 미리보기](./asset/readme/hall-upload.webp)

1. 빌더에서 필요한 조건과 유닛 보드를 설정한 프리셋을 저장합니다.
2. 명예의 전당의 **기록 업로드**에서 플레이어명을 입력하고 저장 프리셋을 선택합니다.
3. 독립 계산 결과를 미리 확인한 후 기록을 업로드합니다. 현재 빌더 입력값·계산 결과·저장 상태는 미리보기 때문에 변경되지 않습니다.

업로드하면 플레이어명과 기록이 공개됩니다. 업로드된 기록은 **프리셋 계산 기반이며 실제 클리어 인증이 아닙니다.** 협동전은 3인 프리셋만 등록할 수 있으며, 중복 기록 또는 계산할 수 없는 프리셋은 등록이 제한됩니다. 기존 기록의 삭제가 필요한 경우 제작자에게 문의합니다.

### 기록 통계

![기록 통계의 분포 그래프와 요약](./asset/readme/hall-stats.webp)

명예의 전당의 **기록 통계**에서 동일한 게임 조건의 공개 기록을 분석합니다. 저장된 프리셋을 선택하면 실제 계산 조건으로 자동 조회하고, 선택하지 않으면 조건과 분석 기준을 직접 설정한 뒤 통계 조회를 실행합니다. 프리셋 선택을 해제하면 현재 조건을 직접 수정할 수 있습니다.

| 분석 항목 | 설명 |
| --- | --- |
| 분석 기준 | 일반 전투: 스펙 DPS·달성률 / 유물 전투: 유물 DPS·달성률 |
| 통계 요약 | 표본 수, 최저·최고·평균·중앙값, 사분위수, 표준편차 |
| 분포 | 히스토그램과 계단형 누적 분포, 최대 96개 대표 포인트 |
| 추천 기록 | 선택한 지표의 최저 수치 TOP 3 및 분석 기록 24개 단위 탐색 |
| 프리셋 비교 | 현재 프리셋 수치를 분포와 비교하며 정확한 위치를 알 수 없으면 범위로 표시 |

그래프에 마우스를 올려 구간·기록 정보를 확인하고 구간 또는 기록을 선택하여 확대하거나 상세 기록을 조회합니다. 상세 기록에서 목록으로 돌아오면 통계 조건과 확대·스크롤 상태가 유지됩니다. **메인으로** 버튼으로 돌아가면 기존 기록 검색 조건과 목록을 복원합니다.

통계는 등록된 보고서의 표기 수치에 기반하며 달성률 100% 미만 기록도 포함합니다. 누락된 DPS는 0으로 취급하지 않습니다. 미등록 프리셋도 비교할 수 있으며 비교용 보고서나 프리셋명·수치를 서버에 등록하거나 전송하지 않습니다. 추천 기록은 실제 클리어 보장이나 인증을 의미하지 않습니다.

### 내 기록 · 소유권 보관

![현재 소유권으로 등록된 내 기록 조회](./asset/readme/hall-my-records.webp)

최초 등록 요청 시 생성한 브라우저 소유권 토큰으로 내 기록을 식별합니다. 플레이어명이나 기기가 같아도 소유권 토큰이 다르면 같은 내 기록으로 조회되지 않습니다. 공개 기록은 D1에 저장되지만 원본 토큰은 브라우저에 보관됩니다.

| 상황 | 사용 방법 |
| --- | --- |
| 기존 브라우저 | 기존 소유권으로 내 기록 조회 |
| 기기·브라우저 변경 또는 GH ↔ CW 이동 | 기존 사이트에서 프리셋 관리 → 백업, 새 사이트에서 가져오기 |
| 관리 버전 3 이하 백업 | 최신화 후 가져오기·백업 (소유권 없는 파일은 현재 소유권 유지) |
| 서로 다른 소유권이 존재 | 기존 소유권을 먼저 백업한 뒤 확인 창에서 교체 여부 결정 |
| 브라우저 데이터 삭제 | 기존 소유권이 포함된 백업을 가져와 복원 |

전체 백업은 기존 프리셋·쥬얼 설정·유닛 보드와 별도로 최상위 `hallOfFame`에 소유권 토큰과 플레이어명을 포함합니다(유효한 소유권이 있는 경우). D1 기록 자체의 복사나 실시간 동기화가 아니라 기존 기록을 조회할 수 있는 소유권 복원입니다. 소유권 없는 과거 백업만으로는 잃어버린 토큰을 복구할 수 없습니다. 백업 파일을 안전하게 보관해야 하며 다른 소유권으로 교체해도 이전 공개 기록이 서버에서 삭제되지는 않습니다.

### 제작자 인증 · 기록 관리

제작자는 기존 잠금 아이콘에서 암호 인증 후 사이드바의 **기록 관리**에서 기록을 삭제할 수 있습니다. 인증 안내와 오류는 인증 버튼 아래에 표시됩니다. 헤더의 로그아웃 아이콘으로 인증을 해제합니다. 인증 토큰은 `sessionStorage`에 저장되며 만료되거나 로그아웃하면 인증을 다시 해야 합니다. 제작자 암호와 인증 토큰은 프리셋 백업·복원에 포함하지 않습니다.

## 기술 및 파일 구성

- **프런트엔드:** HTML, CSS, JavaScript
- **호스팅:** GitHub Pages에 배포 가능한 정적 사이트 (명예의 전당은 CW와 공용 Cloudflare Worker API 및 D1 사용)
- **통합 실행:** `index.html` 단일 진입점, 기능별 JS·CSS 관리
- **명예의 전당:** 저장 프리셋 독립 계산, 기록 카드·검색·등록·통계·인증은 `build/hall.js`, 전용 스타일은 `build/hall.css` (프레임 및 페이지 재로딩 없이 계산)
- **저장 및 백업:** 브라우저 저장소, 프리셋 관리 V4, 소유권 검증·백업·복원; 공개 기록은 공용 D1에 저장
- **이미지:** 기존 공식 에셋 및 README 전용 실제 실행 스크린샷(WebP)

```text
/
├── index.html                  # 통합 진입점 · APP_VERSION
├── nexus/                      # 유닛도감·체크리스트
│   ├── app.js
│   ├── data.js
│   ├── checklist.js
│   ├── responsive.js
│   ├── style.css
│   └── checklist.css
├── build/                      # 빌더
│   ├── app.js
│   ├── calc.js
│   ├── data.js
│   ├── unit.js
│   ├── preset.js
│   ├── preset_io.js
│   ├── responsive.js
│   ├── style.css
│   ├── unit.css
│   ├── preset.css
│   ├── hall.js                 # 명예의 전당·통계·소유권·API
│   └── hall.css                # 명예의 전당 전용 스타일
├── asset/
│   ├── brand/                  # 공식 로고·아이콘·공유 이미지·매니페스트
│   ├── jw/                     # 쥬얼 이미지 25개
│   └── readme/                 # 기능별 실제 실행 스크린샷
├── googlec03dd31e5a5edd69.html
├── README.md
└── RELEASE_NOTES.md
```

공식 로고·아이콘·공유 이미지·매니페스트는 `asset/brand/`에 통합 관리합니다. V1.19에서도 CW와 동일한 공식 브랜드 에셋을 사용하며 공유 이미지의 버전 쿼리를 최신화합니다. README 스크린샷은 실행 리소스와 분리된 `asset/readme/`에 상대 경로로 연결합니다. 프리셋 핵심 로직은 `build/preset.js`, 파일 입출력·백업·최신화는 `build/preset_io.js`, 명예의 전당 소유권 검증과 API 통신은 `build/hall.js`에서 관리합니다. 전체 원본은 GitHub 저장소와 동일한 구조로 유지합니다. Worker API 및 D1은 정적 웹 원본과 별도로 관리합니다.

## 실행 및 GitHub Pages 배포

**로컬 실행:** 프로젝트 최상위 `index.html`을 실행합니다. 브라우저 환경에 따라 로컬 파일 접근과 독립창 기능에 차이가 있을 수 있습니다.

1. GitHub Desktop에서 저장소를 Clone하고 Fetch origin으로 변경 내용을 확인합니다. 필요하면 로컬 변경 사항을 확인한 뒤 Pull origin을 실행합니다.
2. ZIP을 해제하고 버전 폴더 내부 전체 원본을 클론 폴더의 동일한 상대 경로에 반영합니다. `.git/`과 필요한 기존 리소스는 보존하고 삭제·이동된 파일은 별도로 정리합니다. 개인 프리셋 백업은 배포하지 않습니다.
   V9에서 이전하는 경우 `asset/` 최상위에 남은 기존 브랜드 파일 31개를 정리합니다. 기존 V9-Fix2에서 이전하는 경우에도 `asset/brand/`에 최신 원본의 14개 파일만 유지하고 삭제된 미사용 브랜드 파일을 정리합니다. `asset/jw/`와 `asset/readme/`는 유지합니다.
3. GitHub Desktop에서 변경 파일을 확인하고 버전명을 Summary에 입력한 뒤 Commit to main, Push origin을 실행합니다.
4. **Settings → Pages**에서 소스는 **Deploy from a branch**, 브랜치는 `main`, 폴더는 `/(root)`로 지정합니다. 기존 설정이 동일하면 변경하지 않습니다.
5. [배포 사이트](https://nxsweb.github.io/site/)에서 메인 화면, 독립창, 리소스 및 공유 이미지 로딩을 확인합니다.

<details>
<summary><strong>이전 최상위 JS·CSS 구조에서 전환하는 경우 (최초 1회)</strong></summary>

기존 최상위 `build_*.js`, `build_*.css`, `nexus_*.js`, `nexus_*.css`와 중간 작업본의 중복 접두사 파일을 제거하고 최신 `build/`, `nexus/` 폴더 및 `index.html`을 함께 반영합니다. 쥬얼 이미지 영문화가 반영되지 않은 이전 배포본은 `asset/jw/`의 최신 영문 PNG 25개와 `build/unit.js`를 함께 적용한 뒤 구형 한글 파일을 정리합니다. `.git/`과 필요한 기존 리소스는 보존합니다.

</details>

## 버전 및 캐시

최초 공개 버전은 **NXSBuild-V1**, 현재 버전은 **NEXUS-V1.19**입니다. MAJOR.PATCH 2단계 체계를 사용합니다. 프리셋 관리 버전은 4이며 웹 버전과 독립적으로 관리합니다. 배포 ZIP과 최상위 폴더는 버전 구분점 없이 `NEXUS-V119`로 표기합니다. 버전 상수는 `index.html` 상단에서 관리합니다.

```js
window.APP_VERSION = "NEXUS-V1.19";
```

공통 버전이 연결된 JS·CSS, 기존 파비콘, 매니페스트 요청, 쥬얼 이미지는 URL 버전 매개변수를 사용합니다. 검색용 96px 파비콘은 크롤러가 JavaScript 없이 확인할 수 있도록 고정 상대 URL로 정적 선언합니다. Google 검색 파비콘은 호스트 단위로 관리되므로 `https://nxsweb.github.io/`의 홈페이지 설정 및 재수집이 별도로 필요할 수 있습니다. Open Graph·Twitter Card 공유 이미지는 크롤러가 JavaScript 없이 읽을 수 있도록 `index.html`의 정적 메타태그에 새 경로와 동일한 버전 매개변수를 명시합니다. 버전 변경 시 이 정적 URL도 APP_VERSION과 일치하도록 갱신합니다. 매니페스트 내부 아이콘과 공유 서비스의 캐시는 별도 정책이 적용될 수 있으므로 실제 배포 후 확인합니다.

변경 사항은 [RELEASE_NOTES.md](./RELEASE_NOTES.md)에서 확인할 수 있습니다.

## 제작

<p align="center">
  <img src="./asset/brand/vaeron.png" alt="VAERON 공식 제작자 심볼" width="200">
</p>

**VAERON** · NEXUS / SLD PROJECT

<details>
<summary>공식 프로젝트 소개 이미지</summary>

![NEXUS by VAERON 공식 프로젝트 소개 이미지](./asset/brand/og-image.jpg)

<sub>NEXUS 공식 브랜드 에셋</sub>

</details>

---

<sub>© VAERON. NEXUS Project.</sub>
