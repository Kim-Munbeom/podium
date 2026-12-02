# Domain: pota-workflow

Summary: Pota 목표, 작업, 증거를 다룰 때 이 저장소에서 겪은 명령 함정. goal 명령을 쓰기 전에 읽는다.

## Scope

이 저장소의 계획서 `docs/plan/podium-extension.md`를 Pota CLI로 진행하면서 확인한 동작이다.

## Facts

- `goal replan --tasks`는 완료되지 않은 작업 전체를 전달한 목록으로 교체한다. 일부만 담으면 나머지가 로드맵에서 사라진다. 실행 뒤 `goal status`로 확인한다(L26). 선행 작업이 `active`이면 그 작업에 의존하는 작업을 담는 `replan`은 거절된다(L21).
- `goal verify`는 셸 없이 argv를 실행하므로 `&&`가 들어가면 `sh -c`로 감싼다. `--kind`에 여러 증거를 줄 때는 `|`로 구분한다(L2, L8). 산출물을 다시 쓰는 명령은 `--watch`에서 산출물을 뺀다(L5).
- 서브에이전트는 `goal` 명령을 실행하지 않는다. 보고서에는 결과를 "로컬 실행, Pota 미기록"으로 적고 오케스트레이터가 `goal verify`로 다시 실행해 기록한다(L3, L16).
- `triage-plan`처럼 설계 전에 끝나는 작업은 `light` route로 둔다(L1). 승인 게이트는 사용자가 대화에서 직접 승인한 뒤에만 `--approve-gate`로 푼다.
- `goal pause`는 옵션 없이 호출한다(`--reason`을 받지 않는다).

## Policy

- Rule: 증거는 오케스트레이터가 `goal verify`로 직접 실행한 것만 기록하고, worker의 통과 보고는 참고로만 쓴다.
- Rationale: Pota는 도구에 묶인 증거만 완료 근거로 인정한다(L4).

## References

- 계획서 `docs/plan/podium-extension.md`의 Learnings L1~L5, L8, L16, L21, L26.
