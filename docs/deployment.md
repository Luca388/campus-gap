# JCloud 배포와 제출 점검

로컬 검증과 실제 JCloud 배포는 별도 단계입니다. 이 문서에는 계정, 비밀키, 서버 주소를 기록하지 않습니다.

## 서버 준비

과목에서 제공한 인스턴스에 접속해 허용된 외부 포트를 확인합니다. SSH 키는 로컬에 두고 해당 저장소를 읽을 수 있는 권한으로 코드를 받습니다. 공용 서버에 개인 계정 토큰을 남기지 마세요. 데이터 디렉터리는 서버의 지속 저장 공간에 둡니다.

### Docker Compose 방식

Docker와 Compose 플러그인이 설치된 서버에서 실행합니다. 기본은 127.0.0.1의 4173 포트에만 연결됩니다. HTTPS 리버스 프록시에서 앱 전체 경로를 이 포트로 전달하는 구성을 권장합니다. 프론트엔드는 상대 경로 /api를 사용합니다.

```sh
git clone https://github.com/Luca388/campus-gap.git
cd campus-gap
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose exec campus-gap npm run demo
curl -fsS --get --data-urlencode 'campus=전주' http://127.0.0.1:4173/api/rooms | wc -c
```

시연 계정은 컨테이너의 /app/.local 아래에 생성됩니다. 실행 결과에 표시된 경로를 확인하고 비공개로 관리합니다. 로컬 계정 파일을 서버로 복사하지 않습니다. 재배포 시 기존 볼륨을 유지합니다. 공개 시간표를 교체할 때는 백업 후 `docker compose exec campus-gap npm run sync`를 실행합니다.

- HTTPS 프록시에서 서비스할 때는 .env의 COOKIE_SECURE=true를 지정합니다.
- 포트에 직접 연결해야 하면 .env에 BIND_IP=0.0.0.0과 PORT를 설정하고 학교 정책에 맞게 접근 범위를 제한합니다. HTTP에서는 자격 증명이 보호되지 않으므로 실제 사용자 계정은 HTTPS에서만 사용합니다.
- `docker compose logs --tail 50 campus-gap`으로 시작 오류를 확인합니다. 볼륨을 삭제하면 계정, 즐겨찾기, 제보 데이터가 사라집니다.

### Node 직접 실행

Node.js 24와 npm을 설치한 서버에서는 README의 npm ci, npm run build, npm start 순서를 사용합니다. 프로젝트 경로를 작업 디렉터리로 지정하고 서비스 관리자로 Node 프로세스를 유지합니다. 예를 들어 프로젝트를 /srv/campus-gap에 두고 전용 OS 사용자 campus-gap이 데이터 디렉터리에 쓸 수 있으면 아래 설정을 사용할 수 있습니다. Node 실행 경로는 서버에서 command -v node로 확인합니다.

```ini
[Unit]
Description=Campus Gap
After=network.target

[Service]
Type=simple
User=campus-gap
WorkingDirectory=/srv/campus-gap
ExecStart=/usr/bin/node --env-file-if-exists=.env server/index.js
Restart=on-failure
UMask=0077

[Install]
WantedBy=multi-user.target
```

## 제출 전 직접 확인할 항목

- 외부 컴퓨터에서 접속해 학생 로그인, 즐겨찾기, 제보를 확인합니다. 별도 관리자 세션에서 승인 후 학생 화면까지 반영되는지 확인합니다.
- 프로세스를 재시작한 뒤에도 데이터가 남는지 확인하고 채점 기간 중 서버를 유지합니다.
- 실제 개인별 구현과 검증 내역, 배포 주소와 외부 확인 결과를 보고서에 반영합니다. 제출하는 PDF와 docs/report.pdf를 동일하게 유지합니다.
- 시연 영상은 본인이 이해한 코드와 DB 흐름을 설명합니다. 2인 팀이면 각자 맡은 부분을 설명하고 둘 다 제출합니다.
- 저장소에 교수님 읽기 권한을 부여하고 영상 링크 열람을 확인합니다. LMS에 이름·학번·팀원, 저장소 URL, 최종 커밋 SHA, JCloud 주소와 역할별 계정, 시연 순서 및 영상 링크를 작성하고 PDF를 첨부합니다. SHA는 최종 푸시 후 git rev-parse HEAD로 확인합니다.

## 이 프로젝트의 배포 검증 기록

2026년 12월 14일 Ubuntu 24.04 x86_64 인스턴스에서 다음 절차를 검증했습니다. 실제 배포에는 Docker를 사용하지 않았습니다. Docker는 Compose 구성 검사만 수행했습니다.

1. 앱 전용 디렉터리에 Node.js 24.24.0 공식 아카이브를 내려받고 SHA-256 검증 후 runtime에 풀었습니다. app은 소스와 빌드, data는 SQLite와 환경설정 전용입니다.
2. 빌드에 필요한 파일만 전송해 체크섬을 대조했습니다. npm ci, npm test 15개 통과, npm run build를 확인했습니다.
3. 실제 등록한 설정은 [campus-gap.service](../deploy/campus-gap.service)입니다. 배포 시 해당 파일의 사용자와 경로를 서버에 맞게 확인합니다. systemd에서 이 서비스의 자동 시작을 설정하고 data/app.env에서 HOST와 PORT를 지정합니다. 재배포할 때 data를 보존하고 서버에서 새 코드를 빌드한 뒤 서비스만 재시작합니다.
4. CLI 명령은 app 디렉터리에서 실행합니다. PATH에 전용 runtime/bin을 추가하고 DB_PATH를 systemd와 같은 파일로 지정해야 합니다. 예를 들어 `export DB_PATH="$HOME/campus-gap/data/campus.sqlite"`입니다. 계정을 새로 만들 필요가 있을 때만 npm run demo를 실행합니다.
5. 외부 Mac에서 HTTP 주소로 접속해 일회용 학생 가입·로그인, 두 학교 전환, 새로고침 후 즐겨찾기 확인, 제보 접수 및 결과 조회를 검증했습니다. 관리자 로그인은 SSH 터널로 검증했습니다. 서버 재시작 전후 제보 반려 상태가 유지됐습니다. 실제 서버에는 공개 상태를 바꾸지 않도록 승인 대신 반려를 사용했고 승인·대체·만료는 별도 DB에서 검증했습니다.
