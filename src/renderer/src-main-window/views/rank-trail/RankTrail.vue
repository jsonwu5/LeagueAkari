<template>
  <div class="flex h-full flex-col">
    <div
      class="flex shrink-0 items-center gap-3 border-b border-black/10 px-6 py-3 dark:border-white/10"
    >
      <NIcon class="text-2xl text-[#f83f6f]">
        <ArrowTrending20Filled />
      </NIcon>
      <span class="text-base font-bold text-black/80 dark:text-white/80">
        {{ t('rankTrail.title') }}
      </span>
      <span class="text-xs text-black/40 dark:text-white/40">
        {{
          store.overview?.lastSnapshotAt
            ? t('rankTrail.lastSync', { time: formatSyncTime(store.overview.lastSnapshotAt) })
            : t('rankTrail.neverSynced')
        }}
      </span>
      <div class="flex-1"></div>
      <NButton size="small" :loading="exporting" @click="handleExport">
        <template #icon>
          <NIcon><DownloadOutlined /></NIcon>
        </template>
        {{ t('rankTrail.exportJson') }}
      </NButton>
      <NButton size="small" :loading="importing" @click="handleImport">
        <template #icon>
          <NIcon><UploadOutlined /></NIcon>
        </template>
        {{ t('rankTrail.importJson') }}
      </NButton>
      <NButton size="small" :loading="store.refreshing" @click="handleRefresh">
        <template #icon>
          <NIcon><SyncOutlined /></NIcon>
        </template>
        {{ store.refreshing ? t('rankTrail.refreshing') : t('rankTrail.refresh') }}
      </NButton>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-5">
        <div
          v-if="store.overview && !store.overview.isConnected"
          class="rounded-lg bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-300"
        >
          {{ t('rankTrail.notConnected') }}
        </div>

        <div v-if="store.error" class="rounded-lg bg-red-500/10 px-4 py-2 text-sm text-red-500">
          {{ store.error }}
        </div>

        <div
          v-if="store.loading && !store.overview"
          class="flex items-center justify-center py-24 text-black/40 dark:text-white/40"
        >
          <NSpin size="small" />
        </div>

        <div
          v-else-if="!store.overview || !store.overview.hasData"
          class="flex flex-col items-center justify-center gap-3 py-24 text-center"
        >
          <div class="rounded-full bg-black/5 p-5 dark:bg-white/5">
            <NIcon class="text-4xl text-black/30 dark:text-white/30">
              <ArrowTrending20Filled />
            </NIcon>
          </div>
          <div class="text-base font-bold text-black/70 dark:text-white/70">
            {{ t('rankTrail.emptyTitle') }}
          </div>
          <div class="max-w-md text-sm text-black/40 dark:text-white/40">
            {{ t('rankTrail.emptyHint') }}
          </div>
          <NButton size="small" @click="handleRefresh">{{ t('rankTrail.refresh') }}</NButton>
        </div>

        <template v-else>
          <div class="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
              <div class="text-xs text-black/50 dark:text-white/50">
                {{ t('rankTrail.overview.currentRank') }}
              </div>
              <div class="mt-1 text-xl font-bold text-black/85 dark:text-white/85">
                {{ currentRankShort }}
              </div>
              <div class="mt-1 text-xs text-black/45 dark:text-white/45">
                {{ currentRankDetail }}
              </div>
            </div>

            <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
              <div class="text-xs text-black/50 dark:text-white/50">
                {{ t('rankTrail.overview.today') }}
              </div>
              <div class="mt-1 text-xl font-bold" :class="lpClass(store.overview.today.lp)">
                {{ formatLp(store.overview.today.lp) }}
              </div>
              <div class="mt-1 text-xs text-black/45 dark:text-white/45">
                {{ t('rankTrail.overview.games', { count: store.overview.today.games }) }}
                ·
                {{ t('rankTrail.overview.wins', { count: store.overview.today.wins }) }}
                {{ t('rankTrail.overview.losses', { count: store.overview.today.losses }) }}
                <template v-if="store.overview.today.winRate !== null">
                  · {{ formatPercent(store.overview.today.winRate) }}
                </template>
                <template v-if="streakLabel">
                  · <span class="font-semibold" :class="streakClass">{{ streakLabel }}</span>
                </template>
              </div>
            </div>

            <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
              <div class="text-xs text-black/50 dark:text-white/50">
                {{ t('rankTrail.overview.yesterday') }}
              </div>
              <div class="mt-1 text-xl font-bold" :class="lpClass(store.overview.yesterday.lp)">
                {{ formatLp(store.overview.yesterday.lp) }}
              </div>
              <div class="mt-1 text-xs text-black/45 dark:text-white/45">
                {{ t('rankTrail.overview.games', { count: store.overview.yesterday.games }) }}
                ·
                {{ t('rankTrail.overview.wins', { count: store.overview.yesterday.wins }) }}
                {{ t('rankTrail.overview.losses', { count: store.overview.yesterday.losses }) }}
                <template v-if="store.overview.yesterday.winRate !== null">
                  · {{ formatPercent(store.overview.yesterday.winRate) }}
                </template>
              </div>
            </div>

            <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
              <div class="text-xs text-black/50 dark:text-white/50">
                {{ t('rankTrail.overview.week') }}
              </div>
              <div class="mt-1 text-xl font-bold" :class="lpClass(store.overview.week.lp)">
                {{ formatLp(store.overview.week.lp) }}
              </div>
              <div class="mt-1 text-xs text-black/45 dark:text-white/45">
                {{ t('rankTrail.overview.games', { count: store.overview.week.games }) }}
                ·
                {{ t('rankTrail.overview.wins', { count: store.overview.week.wins }) }}
                {{ t('rankTrail.overview.losses', { count: store.overview.week.losses }) }}
                <template v-if="store.overview.week.winRate !== null">
                  · {{ formatPercent(store.overview.week.winRate) }}
                </template>
              </div>
            </div>

            <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
              <div class="text-xs text-black/50 dark:text-white/50">
                {{ t('rankTrail.overview.tracked') }}
              </div>
              <div class="mt-1 text-xl font-bold" :class="lpClass(store.overview.tracked.lp)">
                {{ formatLp(store.overview.tracked.lp) }}
              </div>
              <div class="mt-1 text-xs text-black/45 dark:text-white/45">
                {{ t('rankTrail.overview.seasonRecord') }}
                {{ t('rankTrail.overview.wins', { count: store.overview.season.wins }) }}
                {{ t('rankTrail.overview.losses', { count: store.overview.season.losses }) }}
                <template v-if="store.overview.season.winRate !== null">
                  · {{ formatPercent(store.overview.season.winRate) }}
                </template>
              </div>
            </div>
          </div>

          <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
            <div class="mb-3 flex flex-wrap items-center gap-3">
              <span class="text-sm font-bold text-black/75 dark:text-white/75">
                {{ t('rankTrail.efficiency.title') }}
              </span>
              <div class="flex-1"></div>
              <div class="flex w-4 shrink-0 items-center justify-center">
                <NSpin v-if="efficiencyLoading" size="small" />
              </div>
              <NRadioGroup v-model:value="efficiencyWindow" size="small">
                <NRadioButton value="7d">
                  {{ t('rankTrail.efficiency.window7d') }}
                </NRadioButton>
                <NRadioButton value="20games">
                  {{ t('rankTrail.efficiency.window20Games') }}
                </NRadioButton>
              </NRadioGroup>
            </div>

            <div
              v-if="efficiencyLoading && !efficiency"
              class="flex items-center justify-center py-6 text-black/40 dark:text-white/40"
            >
              <NSpin size="small" />
            </div>

            <div
              v-else-if="!efficiency || efficiency.games === 0"
              class="py-6 text-center text-xs text-black/35 dark:text-white/35"
            >
              {{ t('rankTrail.efficiency.empty') }}
            </div>

            <div
              v-else
              class="transition-opacity duration-200"
              :class="efficiencyLoading ? 'opacity-60' : 'opacity-100'"
            >
              <div class="grid grid-cols-2 gap-3 md:grid-cols-3">
                <div class="rounded-md bg-white/40 p-3 dark:bg-white/5">
                  <div class="text-xs text-black/50 dark:text-white/50">
                    {{ t('rankTrail.efficiency.lpPerGame') }}
                  </div>
                  <div class="mt-1 text-xl font-bold" :class="lpClass(efficiency.lpPerGame)">
                    {{ formatLpPerGame(efficiency.lpPerGame) }}
                  </div>
                </div>

                <div class="rounded-md bg-white/40 p-3 dark:bg-white/5">
                  <div class="text-xs text-black/50 dark:text-white/50">
                    {{ t('rankTrail.efficiency.gamesPer100Lp') }}
                  </div>
                  <div class="mt-1 text-xl font-bold text-black/85 dark:text-white/85">
                    {{ formatGamesPer100Lp(efficiency.gamesPer100Lp) }}
                  </div>
                </div>

                <div class="col-span-2 rounded-md bg-white/40 p-3 md:col-span-1 dark:bg-white/5">
                  <div class="flex items-baseline justify-between gap-2">
                    <div class="text-xs text-black/50 dark:text-white/50">
                      {{ t('rankTrail.efficiency.targetTitle') }}
                    </div>
                    <div class="truncate text-sm font-bold text-black/85 dark:text-white/85">
                      {{ targetRankLabel ?? t('rankTrail.overview.lpUnknown') }}
                    </div>
                  </div>
                  <template v-if="hasTarget">
                    <div class="mt-2.5">
                      <NProgress
                        type="line"
                        :percentage="targetProgress"
                        :height="6"
                        :show-indicator="false"
                        color="#f83f6f"
                      />
                    </div>
                    <div
                      class="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-black/45 dark:text-white/45"
                    >
                      <span>
                        {{
                          t('rankTrail.efficiency.targetRemainingLp', {
                            lp: efficiency.target!.remainingLp
                          })
                        }}
                      </span>
                      <span v-if="targetGamesLabel">{{ targetGamesLabel }}</span>
                      <span v-if="targetHoursLabel">{{ targetHoursLabel }}</span>
                    </div>
                  </template>
                  <div v-else class="mt-2 text-xs text-black/40 dark:text-white/40">
                    {{ t('rankTrail.efficiency.targetEmpty') }}
                  </div>
                </div>
              </div>

              <div class="mt-3 text-xs text-black/45 dark:text-white/45">
                {{ t('rankTrail.overview.games', { count: efficiency.games }) }}
                ·
                {{ t('rankTrail.overview.wins', { count: efficiency.wins }) }}
                {{ t('rankTrail.overview.losses', { count: efficiency.losses }) }}
                <template v-if="efficiency.winRate !== null">
                  · {{ formatPercent(efficiency.winRate) }}
                </template>
                <template v-if="efficiency.avgWinLp !== null || efficiency.avgLossLp !== null">
                  ·
                  {{
                    t('rankTrail.efficiency.averageLp', {
                      win: formatSignedValue(efficiency.avgWinLp),
                      loss: formatSignedValue(efficiency.avgLossLp)
                    })
                  }}
                </template>
              </div>

              <div class="mt-1 text-[11px] text-black/40 dark:text-white/40">
                {{
                  t('rankTrail.efficiency.coverage', {
                    games: efficiency.games,
                    assigned: efficiency.assigned,
                    percent: formatPercent(efficiency.coverage)
                  })
                }}
              </div>

              <div class="mt-2 flex flex-wrap items-center gap-2">
                <div
                  v-if="trendValueLabel"
                  class="flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] dark:bg-white/5"
                >
                  <span class="text-black/40 dark:text-white/40">
                    {{ t('rankTrail.efficiency.chipTrend') }}
                  </span>
                  <span class="font-semibold text-black/70 dark:text-white/70">
                    {{ trendValueLabel }}
                  </span>
                </div>

                <div
                  v-if="comparisonValueLabel"
                  class="flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] dark:bg-white/5"
                >
                  <span class="text-black/40 dark:text-white/40">
                    {{ t('rankTrail.efficiency.chipComparison') }}
                  </span>
                  <span class="font-semibold" :class="lpClass(efficiency.comparison.delta)">
                    {{ comparisonValueLabel }}
                  </span>
                </div>

                <div
                  v-if="drawdownValueLabel"
                  class="flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] dark:bg-white/5"
                >
                  <span class="text-black/40 dark:text-white/40">
                    {{ t('rankTrail.efficiency.chipDrawdown') }}
                  </span>
                  <span class="font-semibold text-black/70 dark:text-white/70">
                    {{ drawdownValueLabel }}
                  </span>
                </div>

                <div
                  v-if="volatilityValueLabel"
                  class="flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] dark:bg-white/5"
                >
                  <span class="text-black/40 dark:text-white/40">
                    {{ t('rankTrail.efficiency.chipVolatility') }}
                  </span>
                  <span class="font-semibold text-black/70 dark:text-white/70">
                    {{ volatilityValueLabel }}
                  </span>
                </div>

                <div
                  v-if="lossStreakValueLabel !== null"
                  class="flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-[11px] dark:bg-white/5"
                >
                  <span class="text-black/40 dark:text-white/40">
                    {{ t('rankTrail.efficiency.chipLossStreak') }}
                  </span>
                  <span class="font-semibold text-black/70 dark:text-white/70">
                    {{ lossStreakValueLabel }}
                  </span>
                </div>
              </div>

              <div class="mt-3 grid gap-3 md:grid-cols-2">
                <div class="rounded-md bg-white/40 p-3 dark:bg-white/5">
                  <div class="mb-2 text-xs text-black/50 dark:text-white/50">
                    {{ t('rankTrail.efficiency.dailyTitle') }}
                  </div>
                  <div class="h-32">
                    <Bar
                      v-if="dailyChart.hasData"
                      :data="dailyChart.data"
                      :options="dailyChart.options"
                    />
                    <div
                      v-else
                      class="flex h-full items-center justify-center text-xs text-black/35 dark:text-white/35"
                    >
                      {{ t('rankTrail.chart.noData') }}
                    </div>
                  </div>
                </div>

                <div class="rounded-md bg-white/40 p-3 dark:bg-white/5">
                  <div class="mb-2 text-xs text-black/50 dark:text-white/50">
                    {{ t('rankTrail.efficiency.championsTitle') }}
                  </div>
                  <div class="flex min-h-32 flex-col gap-1.5">
                    <div
                      v-for="champion in topChampions"
                      :key="champion.championId"
                      class="flex items-center gap-2"
                    >
                      <ChampionIcon
                        :champion-id="champion.championId"
                        class="size-6 shrink-0 rounded"
                        :stretched="false"
                      />
                      <span
                        class="min-w-0 flex-1 truncate text-xs text-black/70 dark:text-white/70"
                      >
                        {{ resources.champions.name(champion.championId) }}
                      </span>
                      <span class="shrink-0 text-[11px] text-black/40 dark:text-white/40">
                        {{ t('rankTrail.overview.games', { count: champion.games }) }}
                        <template v-if="champion.winRate !== null">
                          · {{ formatPercent(champion.winRate) }}
                        </template>
                      </span>
                      <span
                        class="w-20 shrink-0 text-right text-xs font-semibold whitespace-nowrap"
                        :class="lpClass(champion.lpPerGame)"
                      >
                        {{ formatLpPerGame(champion.lpPerGame) }}
                      </span>
                    </div>
                    <div
                      v-if="!topChampions.length"
                      class="py-4 text-center text-xs text-black/35 dark:text-white/35"
                    >
                      {{ t('rankTrail.matches.empty') }}
                    </div>
                  </div>
                </div>
              </div>

              <div
                v-if="!efficiency.hasEnoughSamples"
                class="mt-2 text-[11px] text-amber-600 dark:text-amber-400"
              >
                {{ t('rankTrail.efficiency.lowSample') }}
              </div>
            </div>
          </div>

          <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
            <div class="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span class="text-sm font-bold text-black/75 dark:text-white/75">
                {{ t('rankTrail.chart.title') }}
              </span>
              <NTooltip trigger="hover" :delay="300">
                <template #trigger>
                  <NIcon class="cursor-help text-sm text-black/30 dark:text-white/30">
                    <Info20Regular />
                  </NIcon>
                </template>
                {{ chartHint }}
              </NTooltip>
              <div class="flex-1"></div>
              <NRadioGroup v-model:value="chartMode" size="small" data-chart-modes>
                <NRadioButton value="net">{{ t('rankTrail.chart.mode.net') }}</NRadioButton>
                <NRadioButton value="candle">{{ t('rankTrail.chart.mode.candle') }}</NRadioButton>
                <NRadioButton value="calendar">{{
                  t('rankTrail.chart.mode.calendar')
                }}</NRadioButton>
                <NRadioButton value="bands">{{ t('rankTrail.chart.mode.bands') }}</NRadioButton>
                <NRadioButton value="waterfall">{{
                  t('rankTrail.chart.mode.waterfall')
                }}</NRadioButton>
              </NRadioGroup>
              <NRadioGroup v-model:value="chartRange" size="small" data-chart-range>
                <NRadioButton
                  v-for="option in rangeOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </NRadioButton>
              </NRadioGroup>
            </div>

            <CalendarHeatmap
              v-if="chartMode === 'calendar'"
              :weeks="calendarWeeks"
              :days="calendarDaily"
              class="py-1"
            />
            <div v-else class="h-64">
              <Line
                v-if="modeChart.hasData"
                :key="chartMode"
                :data="modeChart.data"
                :options="modeChart.options"
                :plugins="chartPlugins"
              />
              <div
                v-else
                class="flex h-full items-center justify-center text-sm text-black/35 dark:text-white/35"
              >
                {{ t('rankTrail.chart.noData') }}
              </div>
            </div>
          </div>

          <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
            <div class="mb-3 flex items-center gap-2">
              <span class="text-sm font-bold text-black/75 dark:text-white/75">
                {{ t('rankTrail.overview.championWinRate') }}
              </span>
              <span class="text-xs text-black/40 dark:text-white/40">
                {{ t('rankTrail.overview.games', { count: store.matches.length }) }}
              </span>
            </div>
            <div class="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
              <div
                v-for="champion in championStats"
                :key="champion.championId"
                class="flex items-center gap-2.5 rounded-md bg-white/40 px-3 py-2 dark:bg-white/5"
              >
                <ChampionIcon
                  :champion-id="champion.championId"
                  class="size-9 shrink-0 rounded"
                  :stretched="false"
                />
                <div class="min-w-0 flex-1">
                  <div class="truncate text-xs font-semibold text-black/75 dark:text-white/75">
                    {{ resources.champions.name(champion.championId) }}
                  </div>
                  <div class="text-[11px] text-black/40 dark:text-white/40">
                    {{ t('rankTrail.overview.games', { count: champion.games }) }}
                    · KDA
                    {{ formatKda(champion.kills, champion.deaths, champion.assists) }}
                  </div>
                </div>
                <div class="text-sm font-bold" :class="winRateClass(champion.winRate)">
                  {{ formatPercent(champion.winRate) }}
                </div>
              </div>
              <div
                v-if="!championStats.length"
                class="col-span-full py-6 text-center text-xs text-black/35 dark:text-white/35"
              >
                {{ t('rankTrail.matches.empty') }}
              </div>
            </div>
          </div>

          <div class="rounded-lg bg-black/5 p-4 dark:bg-white/5">
            <div class="mb-3 flex flex-wrap items-center gap-3">
              <span class="text-sm font-bold text-black/75 dark:text-white/75">
                {{ t('rankTrail.matches.title') }}
              </span>
              <span class="text-xs text-black/40 dark:text-white/40">
                {{ t('rankTrail.overview.games', { count: store.totalMatches }) }}
              </span>
              <div class="flex-1"></div>
              <NRadioGroup v-model:value="resultFilter" size="small">
                <NRadioButton value="all">{{ t('rankTrail.matches.filterAll') }}</NRadioButton>
                <NRadioButton value="win">{{ t('rankTrail.matches.filterWin') }}</NRadioButton>
                <NRadioButton value="loss">{{ t('rankTrail.matches.filterLoss') }}</NRadioButton>
              </NRadioGroup>
            </div>

            <div class="flex flex-col gap-2">
              <div
                v-for="match in visibleMatches"
                :key="match.gameId"
                class="flex items-start gap-2"
              >
                <div v-if="matchSummary(match.gameId) && displayPuuid" class="min-w-0 flex-1">
                  <MatchCard
                    :summary="matchSummary(match.gameId)"
                    :puuid="displayPuuid"
                    :details="matchDetails(match.gameId)"
                    :loading-details="detailLoading.get(match.gameId) ?? false"
                    @load-details="loadMatchDetails"
                  />
                </div>

                <div
                  v-else
                  class="flex min-h-[116px] min-w-0 flex-1 items-center gap-3 rounded-md bg-white/40 px-3 py-2 dark:bg-white/5"
                >
                  <div
                    class="h-12 w-1 shrink-0 rounded-full"
                    :class="match.win ? 'bg-emerald-500' : 'bg-red-500'"
                  ></div>

                  <ChampionIcon
                    :champion-id="match.championId"
                    class="size-11 shrink-0 rounded"
                    :stretched="false"
                  />

                  <div class="flex w-10 shrink-0 flex-col gap-0.5">
                    <SummonerSpellDisplay :spell-id="match.spell1Id" :size="18" :delay="100" />
                    <SummonerSpellDisplay :spell-id="match.spell2Id" :size="18" :delay="100" />
                  </div>

                  <div class="w-24 shrink-0">
                    <div
                      class="text-sm font-bold"
                      :class="match.win ? 'text-emerald-500' : 'text-red-500'"
                    >
                      {{
                        match.win ? t('rankTrail.matches.victory') : t('rankTrail.matches.defeat')
                      }}
                    </div>
                    <div class="text-xs text-black/45 dark:text-white/45">
                      {{
                        t('rankTrail.matches.kda', {
                          kills: match.kills,
                          deaths: match.deaths,
                          assists: match.assists
                        })
                      }}
                    </div>
                  </div>

                  <div class="hidden shrink-0 items-center gap-0.5 sm:flex">
                    <ItemDisplay
                      v-for="(itemId, index) in match.items.slice(0, 6)"
                      :key="index"
                      :item-id="itemId"
                      :size="22"
                    />
                    <ItemDisplay :item-id="match.items[6]" :size="22" is-trinket />
                  </div>

                  <div
                    class="hidden min-w-0 flex-1 grid-cols-3 gap-2 text-xs text-black/45 lg:grid xl:grid-cols-5 dark:text-white/45"
                  >
                    <span>{{ t('rankTrail.matches.cs', { cs: match.totalMinionsKilled }) }}</span>
                    <span>
                      {{
                        t('rankTrail.matches.damage', {
                          value: formatDamage(match.totalDamageDealtToChampions)
                        })
                      }}
                    </span>
                    <span>{{
                      t('rankTrail.matches.gold', { value: formatDamage(match.goldEarned) })
                    }}</span>
                    <span>{{ t('rankTrail.matches.vision', { value: match.visionScore }) }}</span>
                    <span>{{ formatDuration(match.gameDuration) }}</span>
                  </div>
                </div>

                <div
                  class="flex h-[116px] w-36 shrink-0 flex-col items-center justify-center gap-0.5 rounded border border-solid border-black/10 bg-neutral-100/95 px-2 text-center dark:border-white/10 dark:bg-neutral-900/95"
                >
                  <div class="text-lg font-bold" :class="lpClass(match.lpDelta)">
                    {{ formatMatchLp(match.lpDelta) }}
                  </div>
                  <div class="text-[11px] text-black/45 dark:text-white/45">
                    {{ matchRankChange(match) }}
                  </div>
                  <div
                    v-if="match.outcome"
                    class="text-[11px] font-semibold"
                    :class="match.outcome === 'promotion' ? 'text-emerald-500' : 'text-red-500'"
                  >
                    {{
                      match.outcome === 'promotion'
                        ? t('rankTrail.matches.promotion')
                        : t('rankTrail.matches.demotion')
                    }}
                  </div>
                  <div class="text-[11px] text-black/40 dark:text-white/40">
                    {{ formatWeekday(match.gameCreation) }} {{ formatTime(match.gameCreation) }}
                  </div>
                </div>
              </div>

              <div
                v-if="!visibleMatches.length"
                class="py-10 text-center text-sm text-black/35 dark:text-white/35"
              >
                {{ t('rankTrail.matches.empty') }}
              </div>

              <div
                v-if="store.matches.length < store.totalMatches"
                class="flex justify-center pt-1"
              >
                <NButton size="small" text :loading="loadingMore" @click="loadMoreMatches">
                  {{ t('rankTrail.matches.loadMore') }}
                </NButton>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import MatchCard from '@renderer-shared/components/match-card/MatchCard.vue'
import { useAkariResourceProvider } from '@renderer-shared/providers/akari-resource'
import { useInstance } from '@renderer-shared/shards'
import { LeagueClientRenderer } from '@renderer-shared/shards/league-client'
import { useLeagueClientStore } from '@renderer-shared/shards/league-client/store'
import { RankTrailRenderer } from '@renderer-shared/shards/rank-trail'
import { useRankTrailStore } from '@renderer-shared/shards/rank-trail/store'
import type { LcuOrSgpGameDetails, LcuOrSgpGameSummary } from '@shared/data-adapter/wrapper'
import type {
  RankTrailEfficiencyDto,
  RankTrailEfficiencyWindow,
  RankTrailMatchDto,
  RankTrailMatchRankDto,
  RankTrailSnapshotDto
} from '@shared/shards/rank-trail'
import {
  RANK_TRAIL_DIVISION_ORDER,
  RANK_TRAIL_TIER_ORDER,
  isApexTier
} from '@shared/shards/rank-trail/rank'
import { DownloadOutlined, SyncOutlined, UploadOutlined } from '@vicons/antd'
import { ArrowTrending20Filled, Info20Regular } from '@vicons/fluent'
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from 'chart.js'
import dayjs from 'dayjs'
import { useTranslation } from 'i18next-vue'
import {
  NButton,
  NIcon,
  NProgress,
  NRadioButton,
  NRadioGroup,
  NSpin,
  NTooltip,
  useMessage
} from 'naive-ui'
import PQueue from 'p-queue'
import { computed, onActivated, ref, shallowReactive, shallowRef, watch } from 'vue'
import { Bar, Line } from 'vue-chartjs'

import ChampionIcon from '@renderer-shared/components/widgets/ChampionIcon.vue'
import ItemDisplay from '@renderer-shared/components/widgets/ItemDisplay.vue'
import SummonerSpellDisplay from '@renderer-shared/components/widgets/SummonerSpellDisplay.vue'

import CalendarHeatmap from './CalendarHeatmap.vue'
import { buildDailyLpPoints, type DailyLpPoint } from './chart-utils'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarController,
  BarElement,
  Tooltip,
  Legend,
  Filler
)

type ChartRange = '7d' | '30d' | 'all'
type ChartMode = 'net' | 'candle' | 'calendar' | 'bands' | 'waterfall'
type ResultFilter = 'all' | 'win' | 'loss'

interface ChartDisplay {
  hasData: boolean
  data: any
  options: any
}

const { t } = useTranslation()
const resources = useAkariResourceProvider()
const lcs = useLeagueClientStore()
const lc = useInstance(LeagueClientRenderer)
const rt = useInstance(RankTrailRenderer)
const store = useRankTrailStore()
const message = useMessage()

const chartRange = ref<ChartRange>('7d')
const chartMode = ref<ChartMode>('net')
const resultFilter = ref<ResultFilter>('all')
const loadingMore = ref(false)
const exporting = ref(false)
const importing = ref(false)
const lastPuuid = ref<string | null>(null)
const efficiencyWindow = ref<'7d' | '20games'>('7d')
const efficiency = shallowRef<RankTrailEfficiencyDto | null>(null)
const efficiencyLoading = ref(false)

const summaryCache = shallowReactive(new Map<number, LcuOrSgpGameSummary>())
const detailCache = shallowReactive(new Map<number, LcuOrSgpGameDetails>())
const detailLoading = shallowReactive(new Map<number, boolean>())
const summaryFailed = new Set<number>()
const summaryPending = new Set<number>()
const summaryQueue = new PQueue({ concurrency: 4 })

const currentPuuid = computed(() => lcs.summoner.me?.puuid ?? store.overview?.puuid ?? undefined)
const displayPuuid = computed(() => store.overview?.puuid ?? lcs.summoner.me?.puuid ?? undefined)

const efficiencyQuery = computed<RankTrailEfficiencyWindow>(() =>
  efficiencyWindow.value === '7d' ? { type: 'days', days: 7 } : { type: 'games', count: 20 }
)

let efficiencyRequestId = 0

const loadEfficiency = async () => {
  const requestId = ++efficiencyRequestId

  efficiencyLoading.value = true

  try {
    const result = await rt.getEfficiency(efficiencyQuery.value, displayPuuid.value)

    if (requestId === efficiencyRequestId) {
      efficiency.value = result
    }
  } catch {
    if (requestId === efficiencyRequestId) {
      efficiency.value = null
    }
  } finally {
    if (requestId === efficiencyRequestId) {
      efficiencyLoading.value = false
    }
  }
}

const currentRankShort = computed(() => {
  const rank = store.overview?.current
  if (!rank) {
    return t('rankTrail.rank.unranked')
  }

  const tier = tierName(rank.tier)
  if (isApexTier(rank.tier)) {
    return tier
  }

  return `${tier} ${rank.division}`
})

const currentRankDetail = computed(() => {
  const rank = store.overview?.current
  if (!rank) {
    return t('rankTrail.rank.unknown')
  }

  return t('rankTrail.rank.lp', { lp: rank.leaguePoints })
})

const chartRangeStart = computed(() => {
  if (chartRange.value === 'all') {
    return 0
  }

  const days = chartRange.value === '7d' ? 7 : 30
  return dayjs().subtract(days, 'day').startOf('day').valueOf()
})

const chartPoints = computed(() => {
  const snapshots = store.snapshots
  if (!snapshots.length) {
    return [] as RankTrailSnapshotDto[]
  }

  if (chartRange.value === 'all') {
    return snapshots
  }

  const start = chartRangeStart.value

  return snapshots.filter((snapshot) => new Date(snapshot.capturedAt).getTime() >= start)
})

const rangeMatches = computed(() => {
  const start = chartRangeStart.value

  if (!start) {
    return store.matches
  }

  return store.matches.filter((match) => new Date(match.gameCreation).getTime() >= start)
})

const dailyPoints = computed(() =>
  buildDailyLpPoints(chartPoints.value, rangeMatches.value, chartRangeStart.value)
)

const calendarDaily = computed(() => buildDailyLpPoints(store.snapshots, store.matches, 0))

const calendarWeeks = computed(() => {
  if (chartRange.value === '7d') return 12
  if (chartRange.value === '30d') return 26
  return 52
})

const rangeOptions = computed(() => {
  if (chartMode.value === 'calendar') {
    return [
      { value: '7d' as const, label: t('rankTrail.chart.range3m') },
      { value: '30d' as const, label: t('rankTrail.chart.range6m') },
      { value: 'all' as const, label: t('rankTrail.chart.range1y') }
    ]
  }

  return [
    { value: '7d' as const, label: t('rankTrail.chart.range7d') },
    { value: '30d' as const, label: t('rankTrail.chart.range30d') },
    { value: 'all' as const, label: t('rankTrail.chart.rangeAll') }
  ]
})

const chartHint = computed(() => t(`rankTrail.chart.hint.${chartMode.value}`))

const isDark = computed(() => resources.runtime.colorMode === 'dark')

const tickColor = () => (isDark.value ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.5)')
const gridColor = () => (isDark.value ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)')

const LINE_COLOR = '#f83f6f'
const LINE_FILL = 'rgba(248, 63, 111, 0.12)'
const WIN_COLOR = '#10b981'
const LOSS_COLOR = '#ef4444'
const WIN_FILL = 'rgba(16, 185, 129, 0.65)'
const LOSS_FILL = 'rgba(239, 68, 68, 0.65)'

const xScaleOptions = () => ({
  grid: {
    display: false
  },
  ticks: {
    maxTicksLimit: 8,
    maxRotation: 0,
    color: tickColor()
  }
})

const rankYScale = () => ({
  beginAtZero: false,
  grace: '6%',
  grid: {
    color: gridColor()
  },
  ticks: {
    maxTicksLimit: 6,
    precision: 0,
    font: { size: 10 },
    color: tickColor(),
    callback: (value: any) => rankAxisLabel(Number(value))
  }
})

const baseChartOptions = () => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: 200
  },
  plugins: {
    datalabels: {
      display: false
    },
    legend: {
      display: false
    }
  }
})

const formatSignedLp = (value: number | null) => {
  if (value === null) {
    return t('rankTrail.matches.lpPending')
  }

  if (value === 0) {
    return '0 LP'
  }

  return `${value > 0 ? '+' : ''}${Number(value.toFixed(1))} LP`
}

const formatKda = (kills: number, deaths: number, assists: number) => {
  return Number(((kills + assists) / Math.max(deaths, 1)).toFixed(1))
}

const formatTsFull = (ts: number) => formatFullTime(dayjs(ts).toISOString())

const formatDayLabel = (day: DailyLpPoint) =>
  chartRange.value === 'all' ? dayjs(day.day).format('YYYY-MM-DD') : dayjs(day.day).format('MM-DD')

const netChart = computed<ChartDisplay>(() => {
  const points = new Map<number, { ts: number; score: number | null; delta: number | null }>()

  for (const snapshot of chartPoints.value) {
    const ts = new Date(snapshot.capturedAt).getTime()
    const item = points.get(ts) ?? { ts, score: null, delta: null }
    item.score = snapshot.rankScore
    points.set(ts, item)
  }

  for (const match of rangeMatches.value) {
    if (match.lpDelta === null) {
      continue
    }

    const ts = new Date(match.gameCreation).getTime()
    const item = points.get(ts) ?? { ts, score: null, delta: null }
    item.delta = match.lpDelta
    points.set(ts, item)
  }

  const rows = [...points.values()].toSorted((a, b) => a.ts - b.ts)
  const options = baseChartOptions()

  return {
    hasData: chartPoints.value.length > 0 && rows.length > 0,
    data: {
      labels: rows.map((row) => formatChartLabel(dayjs(row.ts).toISOString())),
      datasets: [
        {
          type: 'line',
          label: t('rankTrail.chart.title'),
          data: rows.map((row) => row.score),
          borderColor: LINE_COLOR,
          backgroundColor: LINE_FILL,
          pointBackgroundColor: LINE_COLOR,
          pointBorderColor: LINE_COLOR,
          fill: true,
          spanGaps: true,
          tension: 0.25,
          borderWidth: 2,
          pointRadius: rows.length > 80 ? 0 : 2,
          pointHoverRadius: 4,
          yAxisID: 'y',
          order: 1
        },
        {
          type: 'bar',
          label: t('rankTrail.chart.mode.net'),
          data: rows.map((row) => row.delta),
          backgroundColor: rows.map((row) =>
            row.delta === null ? 'transparent' : row.delta >= 0 ? WIN_FILL : LOSS_FILL
          ),
          borderRadius: 2,
          barThickness: 6,
          yAxisID: 'y1',
          order: 0
        }
      ]
    },
    options: {
      ...options,
      interaction: {
        mode: 'index' as const,
        intersect: false
      },
      plugins: {
        ...options.plugins,
        tooltip: {
          mode: 'index' as const,
          intersect: false,
          filter: (item: any) => item.parsed.y !== null,
          callbacks: {
            title: (items: any[]) => {
              const row = rows[items[0]?.dataIndex ?? 0]
              return row ? formatTsFull(row.ts) : ''
            },
            label: (context: any) => {
              if (context.dataset.yAxisID === 'y1') {
                return `${t('rankTrail.chart.mode.net')}: ${formatSignedLp(context.parsed.y)}`
              }

              return rankLabelFromScore(context.parsed.y)
            }
          }
        }
      },
      scales: {
        x: xScaleOptions(),
        y: rankYScale(),
        y1: {
          position: 'right' as const,
          grid: {
            display: false
          },
          border: {
            display: false
          },
          ticks: {
            maxTicksLimit: 4,
            font: { size: 10 },
            color: tickColor(),
            callback: (value: any) => `${Number(value) > 0 ? '+' : ''}${Math.round(Number(value))}`
          }
        }
      }
    }
  }
})

const candlePoints = computed(() =>
  dailyPoints.value.filter((point) => point.open !== null && point.close !== null)
)

const candleChart = computed<ChartDisplay>(() => {
  const points = candlePoints.value
  const options = baseChartOptions()
  const upColors = points.map((point) => (point.close! >= point.open! ? WIN_COLOR : LOSS_COLOR))
  const bodyColors = points.map((point) => (point.close! >= point.open! ? WIN_FILL : LOSS_FILL))

  return {
    hasData: points.length > 0,
    data: {
      labels: points.map(formatDayLabel),
      datasets: [
        {
          type: 'bar',
          label: 'wick',
          data: points.map((point) => [point.low, point.high]),
          backgroundColor: upColors,
          barThickness: 2,
          grouped: false,
          yAxisID: 'y',
          order: 1
        },
        {
          type: 'bar',
          label: t('rankTrail.chart.mode.candle'),
          data: points.map((point) => {
            const open = point.open!
            const close = point.close!
            const low = Math.min(open, close)
            const high = Math.max(open, close)
            return high - low < 1 ? [low, low + 1] : [low, high]
          }),
          backgroundColor: bodyColors,
          borderColor: upColors,
          borderWidth: 1,
          borderRadius: 1,
          barThickness: 12,
          grouped: false,
          yAxisID: 'y',
          order: 0
        }
      ]
    },
    options: {
      ...options,
      interaction: {
        mode: 'index' as const,
        intersect: false
      },
      plugins: {
        ...options.plugins,
        tooltip: {
          mode: 'index' as const,
          intersect: false,
          filter: (item: any) => item.datasetIndex === 1,
          callbacks: {
            title: (items: any[]) => {
              const point = points[items[0]?.dataIndex ?? 0]
              return point ? `${dayjs(point.day).format('YYYY-MM-DD')}` : ''
            },
            label: (context: any) => {
              const point = points[context.dataIndex]
              if (!point) {
                return ''
              }

              return [
                `${t('rankTrail.chart.candle.open')}: ${point.open} LP`,
                `${t('rankTrail.chart.candle.close')}: ${point.close} LP`,
                `${t('rankTrail.chart.candle.high')}: ${point.high} LP`,
                `${t('rankTrail.chart.candle.low')}: ${point.low} LP`,
                t('rankTrail.overview.games', { count: point.games })
              ]
            }
          }
        }
      },
      scales: {
        x: xScaleOptions(),
        y: rankYScale()
      }
    }
  }
})

const waterfallPoints = computed(() =>
  dailyPoints.value.filter(
    (point) => point.open !== null && point.close !== null && point.open !== point.close
  )
)

const waterfallChart = computed<ChartDisplay>(() => {
  const points = waterfallPoints.value
  const options = baseChartOptions()
  const up = points.map((point) => point.close! >= point.open!)
  const colors = up.map((isUp) => (isUp ? WIN_FILL : LOSS_FILL))
  const borders = up.map((isUp) => (isUp ? WIN_COLOR : LOSS_COLOR))

  return {
    hasData: points.length > 0,
    data: {
      labels: points.map(formatDayLabel),
      datasets: [
        {
          type: 'bar',
          label: t('rankTrail.chart.mode.waterfall'),
          data: points.map((point) => [point.open, point.close]),
          backgroundColor: colors,
          borderColor: borders,
          borderWidth: 1,
          borderRadius: 2,
          barPercentage: 0.7,
          maxBarThickness: 48,
          yAxisID: 'y'
        }
      ]
    },
    options: {
      ...options,
      plugins: {
        ...options.plugins,
        tooltip: {
          mode: 'index' as const,
          intersect: false,
          callbacks: {
            title: (items: any[]) => {
              const point = points[items[0]?.dataIndex ?? 0]
              return point ? dayjs(point.day).format('YYYY-MM-DD') : ''
            },
            label: (context: any) => {
              const point = points[context.dataIndex]
              if (!point) {
                return ''
              }

              const delta = point.close! - point.open!

              return [
                t('rankTrail.chart.candle.change', {
                  from: `${point.open} LP`,
                  to: `${point.close} LP`
                }),
                `${delta > 0 ? '+' : ''}${delta} LP`,
                t('rankTrail.overview.games', { count: point.games })
              ]
            }
          }
        }
      },
      scales: {
        x: xScaleOptions(),
        y: rankYScale()
      }
    }
  }
})

const rankStep = (score: number) => {
  if (score < 2800) {
    return Math.floor(score / 100)
  }

  if (score < 3200) {
    return 28
  }

  if (score < 3600) {
    return 32
  }

  return 36
}

const bandHighlights = computed(() => {
  const points = chartPoints.value
  const result = points.map(() => null as 'promotion' | 'demotion' | null)

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1].rankScore
    const current = points[i].rankScore

    if (rankStep(prev) === rankStep(current)) {
      continue
    }

    result[i] = current > prev ? 'promotion' : 'demotion'
  }

  return result
})

const bandsChart = computed<ChartDisplay>(() => {
  const points = chartPoints.value
  const highlights = bandHighlights.value
  const options = baseChartOptions()

  return {
    hasData: points.length > 0,
    data: {
      labels: points.map((point) => formatChartLabel(point.capturedAt)),
      datasets: [
        {
          type: 'line',
          label: t('rankTrail.chart.title'),
          data: points.map((point) => point.rankScore),
          borderColor: LINE_COLOR,
          backgroundColor: 'rgba(248, 63, 111, 0.06)',
          pointBackgroundColor: highlights.map((outcome) =>
            outcome === 'promotion' ? WIN_COLOR : outcome === 'demotion' ? LOSS_COLOR : LINE_COLOR
          ),
          pointBorderColor: highlights.map((outcome) =>
            outcome === 'promotion' ? WIN_COLOR : outcome === 'demotion' ? LOSS_COLOR : LINE_COLOR
          ),
          fill: true,
          tension: 0.25,
          borderWidth: 2,
          pointRadius: points.map((_, index) =>
            highlights[index] ? 4 : points.length > 80 ? 0 : 2
          ),
          pointHoverRadius: 5,
          yAxisID: 'y'
        }
      ]
    },
    options: {
      ...options,
      interaction: {
        mode: 'index' as const,
        intersect: false
      },
      plugins: {
        ...options.plugins,
        tooltip: {
          mode: 'index' as const,
          intersect: false,
          callbacks: {
            title: (items: any[]) => {
              const point = points[items[0]?.dataIndex ?? 0]
              return point ? formatFullTime(point.capturedAt) : ''
            },
            label: (context: any) => {
              const outcome = highlights[context.dataIndex]
              const rank = rankLabelFromScore(context.parsed.y)

              if (outcome === 'promotion') {
                return `${rank} · ${t('rankTrail.matches.promotion')}`
              }

              if (outcome === 'demotion') {
                return `${rank} · ${t('rankTrail.matches.demotion')}`
              }

              return rank
            }
          }
        }
      },
      scales: {
        x: xScaleOptions(),
        y: rankYScale()
      }
    }
  }
})

const RANK_BAND_COLORS: Record<string, string> = {
  IRON: '148, 163, 184',
  BRONZE: '180, 83, 9',
  SILVER: '148, 163, 184',
  GOLD: '245, 158, 11',
  PLATINUM: '6, 182, 212',
  EMERALD: '16, 185, 129',
  DIAMOND: '59, 130, 246',
  MASTER: '168, 85, 247',
  GRANDMASTER: '239, 68, 68',
  CHALLENGER: '234, 179, 8'
}

const computeRankBands = (min: number, max: number) => {
  const bands: { from: number; to: number; label: string; tier: string }[] = []

  for (let index = 0; index < 28; index++) {
    const from = index * 100
    const to = from + 100

    if (to <= min || from >= max) {
      continue
    }

    const tier = RANK_TRAIL_TIER_ORDER[Math.floor(index / 4)] ?? 'IRON'
    const division = RANK_TRAIL_DIVISION_ORDER[index % 4] ?? 'IV'

    bands.push({
      from,
      to,
      label: `${tierName(tier)} ${division}`,
      tier
    })
  }

  const apexBands: { from: number; to: number; tier: string }[] = [
    { from: 2800, to: 3200, tier: 'MASTER' },
    { from: 3200, to: 3600, tier: 'GRANDMASTER' },
    { from: 3600, to: Number.POSITIVE_INFINITY, tier: 'CHALLENGER' }
  ]

  for (const band of apexBands) {
    if (band.to <= min || band.from >= max) {
      continue
    }

    bands.push({
      from: band.from,
      to: Math.min(band.to, max),
      label: tierName(band.tier),
      tier: band.tier
    })
  }

  return bands
}

const rankBandsPlugin = {
  id: 'rankTrailRankBands',
  beforeDatasetsDraw(chart: any) {
    const { ctx, chartArea, scales } = chart
    const yScale = scales.y

    if (!ctx || !chartArea || !yScale) {
      return
    }

    const bands = computeRankBands(yScale.min, yScale.max)
    const alpha = isDark.value ? 0.16 : 0.1

    for (const band of bands) {
      const top = yScale.getPixelForValue(band.to)
      const bottom = yScale.getPixelForValue(band.from)

      if (!Number.isFinite(top) || !Number.isFinite(bottom)) {
        continue
      }

      const y = Math.max(chartArea.top, top)
      const height = Math.min(chartArea.bottom, bottom) - y

      if (height <= 0) {
        continue
      }

      ctx.save()
      ctx.fillStyle = `rgba(${RANK_BAND_COLORS[band.tier] ?? '148, 163, 184'}, ${alpha})`
      ctx.fillRect(chartArea.left, y, chartArea.right - chartArea.left, height)

      ctx.setLineDash([3, 3])
      ctx.strokeStyle = isDark.value ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.1)'
      ctx.beginPath()
      ctx.moveTo(chartArea.left, bottom)
      ctx.lineTo(chartArea.right, bottom)
      ctx.stroke()
      ctx.setLineDash([])

      if (height >= 20) {
        ctx.fillStyle = isDark.value ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.32)'
        ctx.font = '9px sans-serif'
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillText(band.label, chartArea.right - 6, y + height / 2)
      }

      ctx.restore()
    }
  }
}

const modeChart = computed<ChartDisplay>(() => {
  if (chartMode.value === 'candle') {
    return candleChart.value
  }

  if (chartMode.value === 'waterfall') {
    return waterfallChart.value
  }

  if (chartMode.value === 'bands') {
    return bandsChart.value
  }

  return netChart.value
})

const chartPlugins = computed(() => (chartMode.value === 'bands' ? [rankBandsPlugin] : []))

const targetRankLabel = computed(() => {
  const target = efficiency.value?.target

  if (!target?.nextTier) {
    return null
  }

  return isApexTier(target.nextTier)
    ? tierName(target.nextTier)
    : `${tierName(target.nextTier)} ${target.nextDivision ?? ''}`.trim()
})

const hasTarget = computed(() => {
  const target = efficiency.value?.target

  return !!target && target.nextRankScore !== null && target.remainingLp !== null
})

const targetProgress = computed(() => {
  const target = efficiency.value?.target

  if (!target || target.nextRankScore === null) {
    return 0
  }

  return Math.min(Math.max(target.currentRankScore % 100, 0), 100)
})

const targetGamesLabel = computed(() => {
  const target = efficiency.value?.target

  if (!target || target.gamesToTarget === null) {
    return null
  }

  return t('rankTrail.efficiency.targetGames', { count: target.gamesToTarget })
})

const targetHoursLabel = computed(() => {
  const target = efficiency.value?.target

  if (!target || target.hoursToTarget === null) {
    return null
  }

  return t('rankTrail.efficiency.targetHours', { hours: target.hoursToTarget.toFixed(1) })
})

const trendValueLabel = computed(() => {
  const trend = efficiency.value?.trend

  if (trend?.previousLpPerGame == null || trend.currentLpPerGame == null) {
    return null
  }

  return `${formatSignedLp(trend.previousLpPerGame)} → ${formatSignedLp(trend.currentLpPerGame)}`
})

const comparisonValueLabel = computed(() => {
  const comparison = efficiency.value?.comparison

  if (!comparison || comparison.delta === null) {
    return null
  }

  return `${comparison.delta > 0 ? '+' : ''}${Number(comparison.delta.toFixed(1))}`
})

const drawdownValueLabel = computed(() => {
  const stability = efficiency.value?.stability

  return stability?.maxDrawdown != null ? `${stability.maxDrawdown} LP` : null
})

const volatilityValueLabel = computed(() => {
  const stability = efficiency.value?.stability

  return stability?.lpStdDev != null ? `${Number(stability.lpStdDev.toFixed(1))} LP` : null
})

const lossStreakValueLabel = computed(() => efficiency.value?.stability?.longestLossStreak ?? null)

const streakLabel = computed(() => {
  const streak = store.overview?.streak

  if (!streak?.type || streak.count < 2) {
    return null
  }

  return streak.type === 'win'
    ? t('rankTrail.overview.winStreak', { count: streak.count })
    : t('rankTrail.overview.lossStreak', { count: streak.count })
})

const streakClass = computed(() =>
  store.overview?.streak?.type === 'win' ? 'text-emerald-500' : 'text-red-500'
)

const topChampions = computed(() => efficiency.value?.champions.slice(0, 5) ?? [])

const dailyChart = computed(() => {
  const points = efficiency.value?.daily ?? []
  const options = baseChartOptions()

  return {
    hasData: points.some((point) => point.lp !== null),
    data: {
      labels: points.map((point) => dayjs(point.day).format('MM-DD')),
      datasets: [
        {
          type: 'bar' as const,
          label: t('rankTrail.efficiency.dailyTitle'),
          data: points.map((point) => point.lp),
          backgroundColor: points.map((point) =>
            point.lp === null ? 'transparent' : point.lp >= 0 ? WIN_FILL : LOSS_FILL
          ),
          borderRadius: 2,
          yAxisID: 'y'
        }
      ]
    },
    options: {
      ...options,
      interaction: {
        mode: 'index' as const,
        intersect: false
      },
      plugins: {
        ...options.plugins,
        tooltip: {
          mode: 'index' as const,
          intersect: false,
          callbacks: {
            label: (context: any) => {
              const point = points[context.dataIndex]

              if (!point) {
                return ''
              }

              return [
                formatSignedLp(point.lp),
                t('rankTrail.overview.games', { count: point.games }),
                t('rankTrail.overview.wins', { count: point.wins }),
                t('rankTrail.overview.losses', { count: point.losses })
              ]
            }
          }
        }
      },
      scales: {
        x: xScaleOptions(),
        y: {
          grid: {
            color: gridColor()
          },
          ticks: {
            maxTicksLimit: 4,
            color: tickColor(),
            callback: (value: any) => formatSignedLp(Number(value))
          }
        }
      }
    }
  }
})

const visibleMatches = computed(() => {
  if (resultFilter.value === 'all') {
    return store.matches
  }

  return store.matches.filter((match) => (resultFilter.value === 'win' ? match.win : !match.win))
})

const matchSummary = (gameId: number) => summaryCache.get(gameId) as LcuOrSgpGameSummary
const matchDetails = (gameId: number) => detailCache.get(gameId)

const ensureSummaries = () => {
  if (!lcs.isConnected || !displayPuuid.value) {
    return
  }

  for (const match of store.matches) {
    if (
      summaryCache.has(match.gameId) ||
      summaryFailed.has(match.gameId) ||
      summaryPending.has(match.gameId)
    ) {
      continue
    }

    summaryPending.add(match.gameId)

    void summaryQueue.add(async () => {
      try {
        const { data } = await lc.api.matchHistory.getGame(match.gameId)
        summaryCache.set(match.gameId, { source: 'lcu', gameId: match.gameId, data })
      } catch {
        summaryFailed.add(match.gameId)
      } finally {
        summaryPending.delete(match.gameId)
      }
    })
  }
}

const loadMatchDetails = async (gameId: number) => {
  if (detailCache.has(gameId) || detailLoading.get(gameId)) {
    return
  }

  detailLoading.set(gameId, true)

  try {
    const { data } = await lc.api.matchHistory.getTimeline(gameId)
    detailCache.set(gameId, { source: 'lcu', gameId, data })
  } catch {
    // 部分对局没有时间线数据，概览仍可展示
  } finally {
    detailLoading.set(gameId, false)
  }
}

const championStats = computed(() => {
  const stats = new Map<
    number,
    {
      championId: number
      games: number
      wins: number
      kills: number
      deaths: number
      assists: number
    }
  >()

  for (const match of store.matches) {
    const current = stats.get(match.championId) ?? {
      championId: match.championId,
      games: 0,
      wins: 0,
      kills: 0,
      deaths: 0,
      assists: 0
    }

    current.games++
    current.wins += match.win ? 1 : 0
    current.kills += match.kills
    current.deaths += match.deaths
    current.assists += match.assists
    stats.set(match.championId, current)
  }

  return [...stats.values()]
    .toSorted((a, b) => b.games - a.games)
    .slice(0, 5)
    .map((item) => ({
      ...item,
      winRate: item.games ? item.wins / item.games : null
    }))
})

const initialize = async (allowRefresh: boolean) => {
  const puuid = lcs.summoner.me?.puuid

  if (puuid && puuid !== lastPuuid.value) {
    lastPuuid.value = puuid

    if (allowRefresh) {
      await rt.refresh(puuid)
    } else {
      await rt.load(puuid)
    }

    return
  }

  await rt.load(puuid ?? lastPuuid.value ?? undefined)

  if (allowRefresh && lcs.isConnected && !store.overview?.lastSnapshotAt) {
    await rt.refresh(puuid)
  }
}

const handleRefresh = async () => {
  const puuid = lcs.summoner.me?.puuid ?? lastPuuid.value ?? undefined
  await rt.refresh(puuid)
  await loadEfficiency()
}

const handleExport = async () => {
  if (exporting.value) {
    return
  }

  exporting.value = true

  try {
    const result = await rt.exportData()

    if (result) {
      message.success(() =>
        t('rankTrail.exportSuccess', {
          snapshots: result.snapshots,
          matches: result.matches,
          path: result.path
        })
      )
    }
  } catch (error: any) {
    message.error(() =>
      t('rankTrail.errorExport', {
        reason: error?.message ?? String(error)
      })
    )
  } finally {
    exporting.value = false
  }
}

const handleImport = async () => {
  if (importing.value) {
    return
  }

  importing.value = true

  try {
    const result = await rt.importData(displayPuuid.value)

    if (result) {
      message.success(() =>
        t('rankTrail.importSuccess', {
          snapshots: result.snapshotsInserted,
          matches: result.matchesInserted
        })
      )
    }
  } catch (error: any) {
    switch (error?.code) {
      case 'InvalidRankTrailFile':
        message.error(() => t('rankTrail.errorCode.InvalidRankTrailFile'))
        break
      case 'InvalidRankTrailData':
        message.error(() => t('rankTrail.errorCode.InvalidRankTrailData'))
        break
      case 'InvalidDatabaseVersion':
        message.error(() => t('rankTrail.errorCode.InvalidDatabaseVersion'))
        break
      default:
        message.error(() =>
          t('rankTrail.errorCode.importDefault', {
            reason: error?.message ?? String(error)
          })
        )
        break
    }
  } finally {
    importing.value = false
  }
}

const loadMoreMatches = async () => {
  if (loadingMore.value) {
    return
  }

  loadingMore.value = true

  try {
    const nextPage = Math.floor(store.matches.length / 100) + 1
    const result = await rt.getMatches(currentPuuid.value, undefined, nextPage)
    const existing = new Set(store.matches.map((match) => match.gameId))
    const merged = [...store.matches]

    for (const match of result.data) {
      if (!existing.has(match.gameId)) {
        merged.push(match)
      }
    }

    store.matches = merged
    store.totalMatches = result.total
  } finally {
    loadingMore.value = false
  }
}

const tierName = (tier: string) => {
  return t(`rankTrail.tier.${tier || 'UNRANKED'}`)
}

const shortRankLabel = (rank: RankTrailMatchRankDto) => {
  const tier = tierName(rank.tier)
  return isApexTier(rank.tier) ? tier : `${tier} ${rank.division}`
}

const rankLabelFromScore = (score: number) => {
  if (score >= 3600) {
    return `${tierName('CHALLENGER')} ${score - 3600} LP`
  }

  if (score >= 3200) {
    return `${tierName('GRANDMASTER')} ${score - 3200} LP`
  }

  if (score >= 2800) {
    return `${tierName('MASTER')} ${score - 2800} LP`
  }

  const tierIndex = Math.floor(score / 400)
  const divisionIndex = Math.floor((score % 400) / 100)

  const tier = RANK_TRAIL_TIER_ORDER[tierIndex] ?? 'IRON'
  const division = RANK_TRAIL_DIVISION_ORDER[divisionIndex] ?? 'IV'
  const lp = Math.round(score % 100)

  return `${tierName(tier)} ${division} ${lp} LP`
}

const rankAxisLabel = (score: number) => {
  if (!Number.isFinite(score)) {
    return ''
  }

  if (score >= 3600) {
    return `${tierName('CHALLENGER')} ${Math.round(score - 3600)}`
  }

  if (score >= 3200) {
    return `${tierName('GRANDMASTER')} ${Math.round(score - 3200)}`
  }

  if (score >= 2800) {
    return `${tierName('MASTER')} ${Math.round(score - 2800)}`
  }

  const tierIndex = Math.floor(score / 400)
  const divisionIndex = Math.floor((score % 400) / 100)
  const tier = RANK_TRAIL_TIER_ORDER[tierIndex]

  if (!tier) {
    return ''
  }

  const lp = Math.round(score % 100)
  return `${tierName(tier)} ${RANK_TRAIL_DIVISION_ORDER[divisionIndex] ?? 'IV'} ${lp}`
}

const matchRankChange = (match: RankTrailMatchDto) => {
  if (!match.rankBefore || !match.rankAfter) {
    return formatDuration(match.gameDuration)
  }

  return t('rankTrail.matches.rankChange', {
    before: shortRankLabel(match.rankBefore),
    after: shortRankLabel(match.rankAfter)
  })
}

const formatLp = (lp: number | null) => {
  if (lp === null) {
    return t('rankTrail.overview.lpUnknown')
  }

  if (lp === 0) {
    return '0 LP'
  }

  return `${lp > 0 ? '+' : ''}${lp} LP`
}

const formatLpPerGame = (value: number | null) => {
  if (value === null) {
    return t('rankTrail.overview.lpUnknown')
  }

  return `${value > 0 ? '+' : ''}${value.toFixed(1)} LP`
}

const formatGamesPer100Lp = (value: number | null) => {
  if (value === null) {
    return t('rankTrail.overview.lpUnknown')
  }

  return t('rankTrail.efficiency.gamesTo100LpValue', { value: value.toFixed(1) })
}

const formatSignedValue = (value: number | null) => {
  if (value === null) {
    return t('rankTrail.overview.lpUnknown')
  }

  return `${value > 0 ? '+' : ''}${Math.round(value)}`
}

const formatMatchLp = (lp: number | null) => {
  if (lp === null) {
    return t('rankTrail.matches.lpPending')
  }

  if (lp === 0) {
    return '0 LP'
  }

  return `${lp > 0 ? '+' : ''}${lp} LP`
}

const lpClass = (lp: number | null) => {
  if (lp === null || lp === 0) {
    return 'text-black/40 dark:text-white/40'
  }

  return lp > 0 ? 'text-emerald-500' : 'text-red-500'
}

const winRateClass = (winRate: number | null) => {
  if (winRate === null) {
    return 'text-black/40 dark:text-white/40'
  }

  return winRate >= 0.5 ? 'text-emerald-500' : 'text-red-500'
}

const formatPercent = (value: number | null) => {
  if (value === null) {
    return '--'
  }

  return `${Math.round(value * 100)}%`
}

const formatDamage = (value: number) => {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`
  }

  return `${value}`
}

const formatDuration = (seconds: number) => {
  return t('rankTrail.matches.duration', { minutes: Math.max(1, Math.round(seconds / 60)) })
}

const formatWeekday = (iso: string) => {
  return t(`rankTrail.weekdays.${dayjs(iso).day()}`)
}

const formatTime = (iso: string) => {
  return dayjs(iso).format('MM-DD HH:mm')
}

const formatFullTime = (iso: string) => {
  return `${formatWeekday(iso)} ${dayjs(iso).format('YYYY-MM-DD HH:mm')}`
}

const formatChartLabel = (iso: string) => {
  return dayjs(iso).format('MM-DD HH:mm')
}

const formatSyncTime = (iso: string) => {
  return dayjs(iso).format('MM-DD HH:mm')
}

let activatedOnce = false

onActivated(() => {
  void initialize(lcs.isConnected && !activatedOnce).then(() => ensureSummaries())
  ensureSummaries()
  void loadEfficiency()
  activatedOnce = true
})

watch(
  () => lcs.summoner.me?.puuid,
  (puuid) => {
    if (puuid && puuid !== lastPuuid.value) {
      lastPuuid.value = puuid
      void rt.refresh(puuid)
    }
  }
)

watch(
  () => store.matches,
  () => void ensureSummaries(),
  { flush: 'post' }
)

watch(displayPuuid, () => {
  summaryFailed.clear()
  ensureSummaries()
  void loadEfficiency()
})

watch(efficiencyWindow, () => void loadEfficiency())

watch(
  () => store.overview?.lastSnapshotAt,
  () => void loadEfficiency()
)

watch(
  () => lcs.isConnected,
  (connected) => {
    if (!connected) {
      return
    }

    summaryFailed.clear()
    ensureSummaries()
  }
)
</script>

<style scoped></style>
