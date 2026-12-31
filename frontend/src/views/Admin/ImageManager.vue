<template>
  <div class="a-page image-page has-action-bar">
    <PageHeader title="图片管理" desc="统一维护工厂图片、导航 Logo、页面单图与图片库；上传后按引用位置展示。" />

    <div class="tabs a-groove">
      <button type="button" class="block-tab" :class="{ active: tab === 'factory' }" @click="tab = 'factory'">工厂图片</button>
      <button type="button" class="block-tab" :class="{ active: tab === 'logo' }" @click="tab = 'logo'">导航 Logo</button>
      <button type="button" class="block-tab" :class="{ active: tab === 'page-hero' }" @click="tab = 'page-hero'">页面单图</button>
      <button type="button" class="block-tab" :class="{ active: tab === 'all' }" @click="tab = 'all'">所有图片</button>
    </div>

    <div v-if="saveError && !modalOpen" class="a-error-text">{{ saveError }}</div>

    <Panel v-if="tab === 'factory'" title="工厂图片" :meta="`${factoryImages.length} 张`">
      <p class="media-hint">比例建议 4:3（560×420），点击缩略图放大；「首页/工厂页」标记决定前台展示位置。</p>
      <EmptyState v-if="!factoryImages.length" title="暂无工厂图片" desc="点击右下角「添加工厂图片」开始。" />
      <div v-else class="media-grid">
        <article v-for="img in pagedFactory" :key="img.id" class="media-card">
          <button type="button" class="media-thumb" @click="img.imageUrl && preview(img.imageUrl)">
            <img v-if="img.imageUrl" :src="img.imageUrl" alt="" loading="lazy" />
            <span v-else class="media-empty">未上传</span>
          </button>
          <div class="media-body">
            <strong class="media-title">{{ img.caption || '（无说明）' }}</strong>
            <div class="media-tags">
              <span class="media-tag">排序 {{ img.sort }}</span>
              <span v-if="img.showOnHome !== false" class="media-tag is-blue">首页</span>
              <span v-if="img.showOnFactory" class="media-tag is-green">工厂页</span>
            </div>
          </div>
          <div class="media-actions">
            <button v-if="canEdit" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="openModal('factory', img)">编辑</button>
            <button v-if="canDelete" type="button" class="a-btn a-btn-danger a-btn-sm" @click="requestDelete(img)">删除引用</button>
          </div>
        </article>
      </div>
      <Pagination :page="factoryPage" :pages="factoryPages" :total="factoryImages.length" @prev="factoryPrev" @next="factoryNext" />
    </Panel>

    <Panel v-if="tab === 'logo'" title="导航 Logo" :meta="`${logoImages.length} 张`">
      <p class="media-hint">透明 PNG，高度 ≥96px；前台按高度 48px 等比缩放，宽度自适应。</p>
      <EmptyState v-if="!logoImages.length" title="暂无 Logo" desc="点击右下角「上传 Logo」开始。" />
      <div v-else class="media-grid is-logo">
        <article v-for="img in pagedLogo" :key="img.id" class="media-card">
          <button type="button" class="media-thumb is-round" @click="img.imageUrl && preview(img.imageUrl)">
            <img v-if="img.imageUrl" :src="img.imageUrl" alt="" loading="lazy" />
            <span v-else class="media-empty">未上传</span>
          </button>
          <div class="media-body">
            <div class="media-tags"><span class="media-tag">排序 {{ img.sort }}</span></div>
          </div>
          <div class="media-actions">
            <button v-if="canEdit" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="openModal('logo', img)">编辑</button>
            <button v-if="canDelete" type="button" class="a-btn a-btn-danger a-btn-sm" @click="requestDelete(img)">删除引用</button>
          </div>
        </article>
      </div>
      <Pagination :page="logoPage" :pages="logoPages" :total="logoImages.length" @prev="logoPrev" @next="logoNext" />
    </Panel>

    <Panel v-if="tab === 'page-hero'" title="页面单图" :meta="`${pageHeroImages.length + contactMapImages.length} 张`">
      <p class="media-hint">一个页面一张：各页顶部大图、首页兜底图；Contact 地图单独分组。</p>
      <EmptyState v-if="!pageHeroImages.length" title="暂无页面单图" desc="点击右下角「添加页面单图」开始。" />
      <div v-else class="media-grid">
        <article v-for="img in pageHeroImages" :key="img.id" class="media-card">
          <button type="button" class="media-thumb" @click="img.imageUrl && preview(img.imageUrl)">
            <img v-if="img.imageUrl" :src="img.imageUrl" alt="" loading="lazy" />
            <span v-else class="media-empty">未上传</span>
          </button>
          <div class="media-body">
            <strong class="media-title">{{ getPageLabel(img.page) }}</strong>
            <div class="media-tags"><span class="media-tag">排序 {{ img.sort }}</span></div>
          </div>
          <div class="media-actions">
            <button v-if="canEdit" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="openModal('page-hero', img)">编辑</button>
            <button v-if="canDelete" type="button" class="a-btn a-btn-danger a-btn-sm" @click="requestDelete(img)">删除引用</button>
          </div>
        </article>
      </div>

      <div class="media-subhead">
        <div>
          <h3>Contact 页地图</h3>
          <p class="media-hint">建议 1200×900（4:3），用于 Contact 页右侧地图区域，铺满裁切。</p>
        </div>
      </div>
      <EmptyState v-if="!contactMapImages.length" title="暂无地图图" desc="点击右下角「添加页面单图」后选择地图类型。" />
      <div v-else class="media-grid">
        <article v-for="img in contactMapImages" :key="img.id" class="media-card">
          <button type="button" class="media-thumb" @click="img.imageUrl && preview(img.imageUrl)">
            <img v-if="img.imageUrl" :src="img.imageUrl" alt="" loading="lazy" />
            <span v-else class="media-empty">未上传</span>
          </button>
          <div class="media-body">
            <strong class="media-title">{{ img.caption || 'Contact 地图' }}</strong>
            <div class="media-tags"><span class="media-tag">排序 {{ img.sort }}</span></div>
          </div>
          <div class="media-actions">
            <button v-if="canEdit" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="openModal('contact-map', img)">编辑</button>
            <button v-if="canDelete" type="button" class="a-btn a-btn-danger a-btn-sm" @click="requestDelete(img)">删除引用</button>
          </div>
        </article>
      </div>
    </Panel>

    <Panel v-if="tab === 'all'" title="所有图片" :meta="`${filteredAllImages.length} 张`">
      <template #tools>
        <button v-if="canDeleteFile" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="openTrash">回收站</button>
        <button v-if="canDeleteFile" type="button" class="a-btn a-btn-danger a-btn-sm" @click="openCleanup">清理未引用图片</button>
      </template>
      <p class="media-hint">统一图片库：标注每张图被站内哪些位置引用；未被引用的文件可删除。</p>
      <div class="chip-row">
        <button
          v-for="f in allFilters"
          :key="f.key"
          type="button"
          class="chip"
          :class="{ active: allFilter === f.key }"
          @click="allFilter = f.key; allPage = 1"
        >{{ f.label }}</button>
      </div>
      <input type="file" accept="image/*" ref="allFileInput" @change="onAllFileSelect" style="display:none" />
      <EmptyState v-if="!pagedAllImages.length" title="暂无图片" desc="点击右下角「上传图片」或切换筛选条件。" />
      <div v-else class="media-grid">
        <article v-for="img in pagedAllImages" :key="img.url" class="media-card">
          <button type="button" class="media-thumb" @click="img.url && preview(img.url)">
            <img v-if="img.url" :src="img.url" alt="" loading="lazy" />
          </button>
          <div class="media-body">
            <div class="all-title">
              <strong class="media-title" :title="img.name">{{ img.name }}</strong>
              <button v-if="canRename" type="button" class="link-btn" @click="openRename(img)">重命名</button>
            </div>
            <div class="media-actions">
              <button v-if="canCopyLink" type="button" class="a-btn a-btn-secondary a-btn-sm" @click="copyImageLink(img.url)">
                {{ copiedUrl === img.url ? '已复制' : '复制链接' }}
              </button>
              <button v-if="canDeleteFile && !img.used" type="button" class="a-btn a-btn-danger a-btn-sm" @click="requestDeleteUnused(img)">删除文件</button>
              <div v-else class="ref-tags">
                <span v-for="r in img.references" :key="r.label" class="media-tag">{{ r.label }}</span>
              </div>
            </div>
          </div>
        </article>
      </div>
      <Pagination :page="allPage" :pages="allPages" :total="filteredAllImages.length" @prev="allPrev" @next="allNext" />
    </Panel>

    <div v-if="modalOpen" class="a-modal-overlay" @click.self="closeModal">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="image-modal-title">
        <div class="a-modal-head">
          <h2 id="image-modal-title" class="a-modal-title">{{ modalTitle }}</h2>
        </div>
        <div class="a-modal-body">
          <div class="a-form-grid">
            <div class="a-field is-wide">
              <span class="a-field-label">图片文件</span>
              <input type="file" accept="image/*" class="a-input" @change="onFileSelect" />
              <div class="picker-row">
                <button type="button" class="a-btn a-btn-secondary a-btn-sm" @click="pickerVisible = true">从图片库选择</button>
                <span class="media-hint">单张不超过 {{ Math.round(MAX_IMAGE_UPLOAD_SIZE / 1024 / 1024) }}MB</span>
              </div>
              <div v-if="form.imageUrl" class="form-preview">
                <img :src="form.imageUrl" alt="" />
                <span class="media-hint">
                  {{ modalType === 'logo' ? '透明 PNG，高度 ≥96px；前台按高度 48px 等比缩放' : modalType === 'page-hero' ? pageHeroHint : modalType === 'contact-map' ? '推荐 1200×900（4:3）' : '推荐 560×420（4:3）' }}
                </span>
              </div>
            </div>

            <label v-if="modalType === 'page-hero'" class="a-field">
              <span class="a-field-label">关联页面</span>
              <select v-model="form.page" class="a-select">
                <option value="home">首页大图（轮播为空时使用）</option>
                <option value="about">About 页顶部大图</option>
                <option value="products">产品页顶部大图（列表/详情共用）</option>
              </select>
            </label>

            <label v-if="modalType !== 'logo'" class="a-field">
              <span class="a-field-label">说明文字</span>
              <input v-model="form.caption" class="a-input" :placeholder="modalType === 'factory' ? '如：Production Workshop' : '可选'" />
            </label>

            <label v-if="modalType !== 'logo'" class="a-field">
              <span class="a-field-label">排序</span>
              <input v-model.number="form.sort" type="number" class="a-input" />
            </label>

            <label v-if="modalType === 'logo' || modalType === 'factory'" class="a-check is-wide">
              <input v-model="form.showOnFactory" type="checkbox" />
              <span>在工厂实景页面展示</span>
            </label>
          </div>
          <div v-if="saveError" class="a-error-text">{{ saveError }}</div>
          <div v-if="saveSuccess" class="a-success-text">已保存，网站将在约 2–10 分钟内自动更新。</div>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="saving" @click="closeModal">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </div>
    </div>

    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除图片引用"
      message="确定要删除该图片在当前页签的引用吗？图片文件仍保留在「所有图片」中，可在那里删除文件。"
      :loading="deleting"
      @cancel="deleteTarget = null"
      @confirm="doDelete"
    />

    <ConfirmDialog
      :visible="!!unusedDeleteTarget"
      title="删除图片文件"
      :message="`确定要删除图片「${unusedDeleteTarget?.name || '未命名'}」吗？该图片未被站内任何位置引用，将物理删除文件且不可恢复。`"
      :loading="unusedDeleting"
      @cancel="unusedDeleteTarget = null"
      @confirm="doDeleteUnused"
    />

    <div v-if="renameTarget" class="a-modal-overlay" @click.self="closeRename">
      <div class="a-modal" role="dialog" aria-modal="true">
        <div class="a-modal-head"><h2 class="a-modal-title">重命名图片</h2></div>
        <div class="a-modal-body">
          <label class="a-field is-wide">
            <span class="a-field-label">图片名称</span>
            <input v-model="renameName" class="a-input" maxlength="100" placeholder="请输入新的图片名称" @keyup.enter="submitRename" />
          </label>
          <div v-if="renameError" class="a-error-text">{{ renameError }}</div>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="closeRename">取消</button>
          <button type="button" class="a-btn a-btn-primary" :disabled="renaming" @click="submitRename">{{ renaming ? '保存中…' : '确定' }}</button>
        </div>
      </div>
    </div>

    <div v-if="watermarkOpen" class="a-modal-overlay" @click.self="closeWatermark">
      <div class="a-modal a-modal-lg" role="dialog" aria-modal="true">
        <div class="a-modal-head"><h2 class="a-modal-title">水印设置</h2></div>
        <div class="a-modal-body">
          <div class="wm-hint">所有模块默认关闭：<strong>开关立即生效</strong>（打开即按当前参数加水印，关闭即恢复原图）；下方参数改完请点「保存参数」。</div>
            <div v-for="m in wmModules" :key="m.moduleCode" class="wm-module-card">
              <div class="wm-module-head">
                <label class="wm-toggle-row">
                  <span class="toggle" :title="m.watermarkEnabled ? '点击关闭该模块水印' : '点击启用该模块水印'">
                    <input type="checkbox" v-model="m.watermarkEnabled" :disabled="m.toggling" @change="onModuleToggle(m)" />
                    <span class="slider"></span>
                  </span>
                  <span>{{ m.moduleName }}</span>
                  <span v-if="isParamsDirty(m)" class="wm-pending">参数未保存</span>
                </label>
                <button @click="saveModuleConfig(m)" class="btn-save btn-sm" :disabled="wmSaving">
                  保存参数
                </button>
              </div>
              <div class="wm-module-body">
                <div class="field">
                  <label>水印文字</label>
                  <input v-model="m.text" placeholder="如 YQ Wire Mesh" maxlength="50" />
                </div>
                <div class="wm-row">
                  <div class="field">
                    <label>文字颜色</label>
                    <AdminColorField v-model="m.color" default-color="#FFFFFF" />
                  </div>
                  <div class="field">
                    <label>透明度 {{ Math.round(m.opacity * 100) }}%</label>
                    <input type="range" min="0" max="100" step="5"
                           :value="Math.round(m.opacity * 100)"
                           @input="m.opacity = +($event.target as HTMLInputElement).value / 100" />
                  </div>
                </div>
                <div class="wm-row">
                  <div class="field">
                    <label>字号（占图片宽度）{{ Math.round(m.fontScale * 100) }}%</label>
                    <input type="range" min="2" max="20" step="1"
                           :value="Math.round(m.fontScale * 100)"
                           @input="m.fontScale = +($event.target as HTMLInputElement).value / 100" />
                  </div>
                  <div class="field">
                    <label>排列模式</label>
                    <select v-model="m.mode">
                      <option value="tile">平铺（防盗）</option>
                      <option value="center">单条居中</option>
                      <option value="top-left">左上角（品牌标识）</option>
                    </select>
                  </div>
                </div>
                <div class="wm-row">
                  <div class="field">
                    <label>旋转角度 {{ m.angle }}°</label>
                    <input type="range" min="-90" max="90" step="5" v-model.number="m.angle" :disabled="m.mode === 'top-left'" />
                  </div>
                  <div class="field">
                    <label>平铺间距 {{ m.spacing }} 倍字号</label>
                    <input type="range" min="0" max="10" step="1" v-model.number="m.spacing" :disabled="m.mode !== 'tile'" />
                  </div>
                </div>
                <div v-if="m.mode === 'top-left'" class="wm-hint wm-hint-inline">左上角模式固定水平、不旋转；距左上边距约图片宽度的 4%，其余参数照常生效。</div>
              </div>
            </div>

          <div v-if="wmSuccess" class="wm-success">{{ wmSuccess }}</div>
          <div v-if="wmRegen" class="wm-regen">
            <div v-if="wmRegen.running" class="wm-regen-line">
              正在更新已有图片：{{ wmRegen.processed }} / {{ wmRegen.total }}，已完成的图片刷新后即可看到效果
            </div>
            <div v-else-if="wmRegen.finishedAt" class="wm-regen-line">
              已有图片处理完成：更新 {{ wmRegen.updated }} 张<template v-if="wmRegen.restored">，恢复原图 {{ wmRegen.restored }} 张</template>
              <template v-if="wmRegen.missing.length">；缺原图 {{ wmRegen.missing.length }} 张</template>
              <template v-if="wmRegen.failed">；失败 {{ wmRegen.failed }} 张</template>
            </div>
            <div v-if="!wmRegen.running && wmRegen.failed && wmRegen.errors.length" class="wm-regen-errors">
              <div v-for="(msg, idx) in wmRegen.errors.slice(0, 5)" :key="idx">· {{ msg }}</div>
            </div>
            <template v-if="!wmRegen.running && wmRegen.missing.length">
              <button class="wm-link" @click="wmMissingOpen = !wmMissingOpen">
                {{ wmMissingOpen ? '收起缺原图清单' : '展开缺原图清单（这些老图需重新上传才能加水印）' }}
              </button>
              <ul v-if="wmMissingOpen" class="wm-missing-list">
                <li v-for="name in wmRegen.missing" :key="name">{{ name }}</li>
              </ul>
            </template>
          </div>
          <div v-if="wmError" class="save-error">{{ wmError }}</div>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" :disabled="wmRegenRunning" @click="manualRegenerate">
            {{ wmRegenRunning ? '更新中…' : '重新生成已有图片' }}
          </button>
          <button type="button" class="a-btn a-btn-primary" @click="closeWatermark">关闭</button>
        </div>
      </div>
    </div>

    <div v-if="cleanupOpen" class="a-modal-overlay" @click.self="closeCleanup">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="cleanup-title">
        <div class="a-modal-head"><h2 id="cleanup-title" class="a-modal-title">清理未引用图片</h2></div>
        <div class="a-modal-body">
          <p class="media-hint">仅清理未被站内任何位置引用的图片（包含草稿与下线内容中的引用）。删除后进入回收站，7 天内可恢复。</p>
          <div class="cleanup-range">
            <label class="a-check"><input v-model="cleanupRange" type="radio" value="48" />仅清理 48 小时前上传的（推荐）</label>
            <label class="a-check"><input v-model="cleanupRange" type="radio" value="all" />清理全部未引用图片</label>
          </div>
          <div v-if="cleanupLoading" class="media-hint">正在统计…</div>
          <template v-else-if="cleanupResult">
            <div class="cleanup-summary">已删除 <strong>{{ cleanupResult.deleted }}</strong> 张，释放 {{ formatBytes(cleanupResult.totalBytes) }}；失败 {{ cleanupResult.failedCount || 0 }} 张。</div>
            <p class="media-hint">可在「回收站」中恢复，或 7 天后自动清除。</p>
            <ul v-if="cleanupResult.failed && cleanupResult.failed.length" class="cleanup-list">
              <li v-for="f in cleanupResult.failed" :key="f.filename"><span class="cleanup-name">{{ f.filename }}</span><span class="cleanup-err">{{ f.error }}</span></li>
            </ul>
          </template>
          <template v-else-if="cleanupPreview">
            <div class="cleanup-summary">候选 <strong>{{ cleanupPreview.candidates }}</strong> 张，共 {{ formatBytes(cleanupPreview.totalBytes) }}</div>
            <ul v-if="cleanupPreview.preview && cleanupPreview.preview.length" class="cleanup-list">
              <li v-for="p in cleanupPreview.preview" :key="p.filename">
                <span class="cleanup-name" :title="p.name">{{ p.name }}</span>
                <span>{{ formatBytes(p.size) }}</span>
              </li>
            </ul>
            <p v-if="cleanupPreview.candidates > (cleanupPreview.preview?.length || 0)" class="media-hint">仅展示前 {{ cleanupPreview.preview.length }} 张。</p>
            <p v-if="!cleanupPreview.candidates" class="media-hint">没有符合条件且未被引用的图片。</p>
          </template>
          <div v-else-if="cleanupError" class="a-error-text">{{ cleanupError }}</div>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="closeCleanup">{{ cleanupResult ? '关闭' : '取消' }}</button>
          <button
            v-if="!cleanupResult"
            type="button"
            class="a-btn a-btn-danger"
            :disabled="cleanupLoading || cleanupExecuting || !cleanupPreview || !cleanupPreview.candidates"
            @click="executeCleanup"
          >{{ cleanupExecuting ? '清理中…' : '执行清理' }}</button>
        </div>
      </div>
    </div>

    <div v-if="trashOpen" class="a-modal-overlay" @click.self="closeTrash">
      <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="trash-title">
        <div class="a-modal-head"><h2 id="trash-title" class="a-modal-title">图片回收站</h2></div>
        <div class="a-modal-body">
          <p class="media-hint">清理的图片在此保留 7 天，可随时恢复；到期自动清除。</p>
          <div v-if="trashLoading" class="media-hint">加载中…</div>
          <EmptyState v-else-if="!trashBatches.length" title="回收站为空" desc="清理未引用图片后会出现在这里。" />
          <ul v-else class="trash-list">
            <li v-for="b in trashBatches" :key="b.batchId" class="trash-item">
              <div class="trash-meta">
                <strong>{{ b.count }} 张 · {{ formatBytes(b.sizeBytes) }}</strong>
                <span>{{ formatDate(b.createdAt) }} 清理，{{ formatDate(b.expiresAt) }} 到期</span>
              </div>
              <button type="button" class="a-btn a-btn-secondary a-btn-sm" :disabled="restoringBatch === b.batchId" @click="restoreBatch(b.batchId)">
                {{ restoringBatch === b.batchId ? '恢复中…' : '恢复' }}
              </button>
            </li>
          </ul>
          <div v-if="trashError" class="a-error-text">{{ trashError }}</div>
        </div>
        <div class="a-modal-foot">
          <button type="button" class="a-btn a-btn-secondary" @click="closeTrash">关闭</button>
        </div>
      </div>
    </div>

    <div v-if="previewImg" class="preview-overlay" @click="previewImg = null">
      <img :src="previewImg" class="preview-full" />
    </div>

    <ImagePicker :visible="pickerVisible" @select="onPickImage" @cancel="pickerVisible = false" />

    <AdminActionBar v-if="canWatermark || canCreate">
      <button v-if="canWatermark" type="button" class="a-btn a-btn-secondary" @click="openWatermark">水印设置</button>
      <button v-if="canCreate" type="button" class="a-btn a-btn-primary" @click="tab === 'all' ? allFileInput?.click() : openModal(tab)">
        {{ tab === 'factory' ? '添加工厂图片' : tab === 'logo' ? '上传 Logo' : tab === 'page-hero' ? '添加页面单图' : '上传图片' }}
      </button>
    </AdminActionBar>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { api, IMAGE_SIZE_LIMIT_MESSAGE, MAX_IMAGE_UPLOAD_SIZE } from '../../api'
import AdminColorField from '../../components/Admin/AdminColorField.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import ImagePicker from '../../components/ImagePicker.vue'
import PageHeader from '../../components/Admin/PageHeader.vue'
import AdminActionBar from '../../components/Admin/AdminActionBar.vue'
import Panel from '../../components/Admin/Panel.vue'
import EmptyState from '../../components/Admin/EmptyState.vue'
import Pagination from '../../components/Admin/Pagination.vue'
import { usePagination } from '../../composables/usePagination'
import { hasPermission } from '../../utils/auth'

const canCreate = computed(() => hasPermission('image.create'))
const canEdit = computed(() => hasPermission('image.edit'))
const canDelete = computed(() => hasPermission('image.delete'))
const canDeleteFile = computed(() => hasPermission('image.deleteFile'))
const canRename = computed(() => hasPermission('image.rename'))
const canCopyLink = computed(() => hasPermission('image.copyLink'))
const canWatermark = computed(() => hasPermission('watermark.manage'))

const tab = ref('factory')

const ALL_PAGE_SIZE = 24

const factoryImages = ref<any[]>([])
const logoImages = ref<any[]>([])
const contactMapImages = ref<any[]>([])
const pageHeroImages = ref<any[]>([])

const allImages = ref<any[]>([])
const allFilter = ref('all')
const allPage = ref(1)
const allFileInput = ref<HTMLInputElement | null>(null)
const unusedDeleteTarget = ref<any>(null)
const unusedDeleting = ref(false)
const copiedUrl = ref('')

const cleanupOpen = ref(false)
const cleanupLoading = ref(false)
const cleanupExecuting = ref(false)
const cleanupRange = ref('48')
const cleanupPreview = ref<any>(null)
const cleanupResult = ref<any>(null)
const cleanupError = ref('')
const trashOpen = ref(false)
const trashLoading = ref(false)
const trashBatches = ref<any[]>([])
const trashError = ref('')
const restoringBatch = ref('')

const renameTarget = ref<any>(null)
const renameName = ref('')
const renameError = ref('')
const renaming = ref(false)

const modalOpen = ref(false)
const modalType = ref('')
const editing = ref<any>(null)
const saving = ref(false)
const saveError = ref('')
const saveSuccess = ref(false)
const deleteTarget = ref<any>(null)
const deleting = ref(false)
type ImageForm = {
  imageUrl: string
  caption: string
  title: string
  subtitle: string
  linkUrl: string
  enabled: boolean
  sort: number
  page: string
  type: string
  showOnFactory: boolean
  showOnHome: boolean
}
const form = ref<ImageForm>({
  imageUrl: '', caption: '', title: '', subtitle: '', linkUrl: '', enabled: true,
  sort: 0, page: 'home', type: '', showOnFactory: false, showOnHome: true,
})
const previewImg = ref<string | null>(null)
const pickerVisible = ref(false)

const watermarkOpen = ref(false)
const wmSaving = ref(false)
const wmError = ref('')
const wmSuccess = ref('')
const wmGlobal = ref<any>({
  text: '', color: '#000000', opacity: 0.25, fontScale: 0.05,
  mode: 'tile', angle: -30, spacing: 3, enabled: false,
})
const wmModules = ref<any[]>([])
const wmRegen = ref<any>(null)
const wmMissingOpen = ref(false)
const wmRegenRunning = computed(() => Boolean(wmRegen.value?.running))
let wmPollTimer: number | null = null
let wmPollCount = 0

const allFilters = [
  { key: 'all', label: '全部' },
  { key: 'product', label: '产品' },
  { key: 'news', label: '新闻' },
  { key: 'factory', label: '工厂图片' },
  { key: 'home', label: '首页配图' },
  { key: 'page-hero', label: '页面背景图' },
  { key: 'docs', label: '资料库' },
  { key: 'logo', label: '导航logo' },
  { key: 'category', label: '类目' },
]

const { page: factoryPage, pages: factoryPages, paged: pagedFactory, prev: factoryPrev, next: factoryNext, reset: factoryReset } = usePagination(factoryImages, 24)
const { page: logoPage, pages: logoPages, paged: pagedLogo, prev: logoPrev, next: logoNext, reset: logoReset } = usePagination(logoImages, 20)

const modalTitle = computed(() => {
  const titles: Record<string, string> = {
    'factory': editing.value?.id ? '编辑工厂图片' : '添加工厂图片',
    'logo': editing.value?.id ? '编辑 Logo' : '上传 Logo',
    'contact-map': editing.value?.id ? '编辑 Contact 地图' : '添加 Contact 地图',
    'page-hero': editing.value?.id ? '编辑页面大图' : '添加页面大图'
  }
  return titles[modalType.value] || ''
})

const getPageLabel = (page: string) => {
  const labels: Record<string, string> = {
    'home': '首页大图（轮播为空时使用）',
    'products': 'Products',
    'about': 'About 页顶部大图',
    'news': 'News',
    'factory': 'Factory'
  }
  return labels[page] || page
}

const pageHeroHint = computed(() =>
  form.value.page === 'about'
    ? '建议 1200×900（4:3），铺满裁切，主体请居中'
    : form.value.page === 'products'
      ? '建议 1920×640（宽屏），前台全宽铺满、桌面显示高度 360（自动裁切），主体请居中；保存后约 2–10 分钟前台更新'
      : '建议 1920×640（宽屏 3:1），铺满裁切，主体请居中；首页轮播为空时使用'
)


const filteredAllImages = computed(() => {
  if (allFilter.value === 'all') return allImages.value
  return allImages.value.filter(
    (img: any) => img.categories && img.categories.includes(allFilter.value)
  )
})

const allPages = computed(() => Math.max(1, Math.ceil(filteredAllImages.value.length / ALL_PAGE_SIZE)))

const pagedAllImages = computed(() => {
  const start = (allPage.value - 1) * ALL_PAGE_SIZE
  return filteredAllImages.value.slice(start, start + ALL_PAGE_SIZE)
})

function allPrev() {
  if (allPage.value > 1) allPage.value--
}

function allNext() {
  if (allPage.value < allPages.value) allPage.value++
}

async function load() {
  try {
    const all = await api.factoryImages.adminList()
    factoryImages.value = all.filter((i: any) => i.type === 'factory')
    logoImages.value = all.filter((i: any) => i.type === 'logo')
    contactMapImages.value = all.filter((i: any) => i.type === 'contact-map')
    pageHeroImages.value = all.filter((i: any) => i.type === 'page-hero')
    factoryReset()
    logoReset()
  } catch (e: any) {
    saveError.value = '加载失败: ' + e.message
  }
}

async function loadAllImages() {
  try {
    allImages.value = await api.factoryImages.allImages()
  } catch (e: any) {
    saveError.value = '加载图片库失败: ' + e.message
  }
}

async function onAllFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > MAX_IMAGE_UPLOAD_SIZE) {
    saveError.value = IMAGE_SIZE_LIMIT_MESSAGE
    return
  }
  try {
    await api.upload.image(file)
    await loadAllImages()
  } catch (err: any) {
    saveError.value = '上传失败: ' + err.message
  }
  (e.target as HTMLInputElement).value = ''
}

async function copyImageLink(url: string) {
  const fullUrl = window.location.origin + url
  try {
    await navigator.clipboard.writeText(fullUrl)
  } catch {
    const input = document.createElement('input')
    input.value = fullUrl
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
  }
  // 复制成功后按钮标记为"已复制"，下次进入页面（组件重新挂载）才恢复为"复制链接"
  copiedUrl.value = url
}

function requestDeleteUnused(img: any) {
  unusedDeleteTarget.value = img
}

async function doDeleteUnused() {
  if (!unusedDeleteTarget.value) return
  unusedDeleting.value = true
  try {
    await api.factoryImages.deleteUnused(unusedDeleteTarget.value.url)
    unusedDeleteTarget.value = null
    await loadAllImages()
  } catch (err: any) {
    alert('删除失败: ' + err.message)
  } finally {
    unusedDeleting.value = false
  }
}

function formatBytes(bytes: number) {
  const value = Number(bytes) || 0
  if (value < 1024) return value + ' B'
  if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' KB'
  return (value / 1024 / 1024).toFixed(1) + ' MB'
}

function formatDate(ts: number) {
  if (!ts) return '-'
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function openCleanup() {
  cleanupOpen.value = true
  cleanupResult.value = null
  cleanupError.value = ''
  cleanupRange.value = '48'
  await loadCleanupPreview()
}

function closeCleanup() {
  cleanupOpen.value = false
  cleanupPreview.value = null
  cleanupResult.value = null
  cleanupError.value = ''
}

async function loadCleanupPreview() {
  cleanupLoading.value = true
  cleanupPreview.value = null
  cleanupError.value = ''
  try {
    const hours = cleanupRange.value === 'all' ? 0 : 48
    cleanupPreview.value = await api.factoryImages.cleanupUnused(hours, true)
  } catch (err: any) {
    cleanupError.value = '统计失败: ' + err.message
  } finally {
    cleanupLoading.value = false
  }
}

async function executeCleanup() {
  if (!cleanupPreview.value?.candidates) return
  cleanupExecuting.value = true
  cleanupError.value = ''
  try {
    const hours = cleanupRange.value === 'all' ? 0 : 48
    cleanupResult.value = await api.factoryImages.cleanupUnused(hours, false)
    await loadAllImages()
  } catch (err: any) {
    cleanupError.value = '清理失败: ' + err.message
  } finally {
    cleanupExecuting.value = false
  }
}

async function openTrash() {
  trashOpen.value = true
  trashError.value = ''
  await loadTrash()
}

function closeTrash() {
  trashOpen.value = false
  trashBatches.value = []
}

async function loadTrash() {
  trashLoading.value = true
  try {
    trashBatches.value = await api.factoryImages.trashList()
  } catch (err: any) {
    trashError.value = '加载回收站失败: ' + err.message
  } finally {
    trashLoading.value = false
  }
}

async function restoreBatch(batchId: string) {
  restoringBatch.value = batchId
  trashError.value = ''
  try {
    await api.factoryImages.restoreTrash(batchId)
    await loadTrash()
    await loadAllImages()
  } catch (err: any) {
    trashError.value = '恢复失败: ' + err.message
  } finally {
    restoringBatch.value = ''
  }
}

function openRename(img: any) {
  renameTarget.value = img
  renameName.value = img.name || ''
  renameError.value = ''
}

function closeRename() {
  renameTarget.value = null
  renameError.value = ''
}

async function submitRename() {
  if (!renameTarget.value) return
  const name = renameName.value.trim()
  if (!name) {
    renameError.value = '图片名称不能为空'
    return
  }
  if (name.length > 100) {
    renameError.value = '图片名称不能超过100个字符'
    return
  }
  renaming.value = true
  renameError.value = ''
  try {
    // url 形如 /uploads/xxx.png，取文件名作为重命名键
    const filename = renameTarget.value.url.split('/').filter(Boolean).pop() || renameTarget.value.url
    await api.factoryImages.renameImage(filename, name)
    const img = allImages.value.find((i: any) => i.url === renameTarget.value.url)
    if (img) img.name = name
    closeRename()
  } catch (err: any) {
    renameError.value = '重命名失败: ' + err.message
  } finally {
    renaming.value = false
  }
}

function openModal(type: string, img?: any) {
  modalType.value = type
  editing.value = img || null
  if (img) {
    form.value = {
      imageUrl: img.imageUrl ?? '',
      caption: img.caption ?? '',
      title: img.title ?? '',
      subtitle: img.subtitle ?? '',
      linkUrl: img.linkUrl ?? '',
      enabled: img.enabled !== false,
      sort: img.sort ?? 0,
      page: img.page ?? 'home',
      type: img.type ?? type,
      showOnFactory: img.showOnFactory ?? false,
      showOnHome: img.showOnHome !== false
    }
  } else {
    form.value = {
      imageUrl: '',
      caption: '',
      title: '',
      subtitle: '',
      linkUrl: '',
      enabled: true,
      sort: 1,
      page: 'home',
      type,
      showOnFactory: false,
      showOnHome: false
    }
  }
  saveError.value = ''
  saveSuccess.value = false
  modalOpen.value = true
}

function closeModal() {
  modalOpen.value = false
  saveSuccess.value = false
}

async function onFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > MAX_IMAGE_UPLOAD_SIZE) {
    saveError.value = IMAGE_SIZE_LIMIT_MESSAGE
    return
  }
  try {
    const res = await api.upload.image(file, modalModuleCode(modalType.value))
    form.value.imageUrl = res.url
  } catch (err: any) {
    saveError.value = '上传失败: ' + err.message
  }
}

/** 弹窗类型 -> 水印模块编码，"所有图片"页签上传不传模块、走全局配置 */
function modalModuleCode(modalType: string): string | undefined {
  const map: Record<string, string> = {
    'factory': 'factory',
    'logo': 'logo',
    'contact-map': 'background',
    'page-hero': 'background',
  }
  return map[modalType]
}

/** 打开水印设置弹窗，加载全局与各模块配置 */
async function openWatermark() {
  wmError.value = ''
  wmMissingOpen.value = false
  watermarkOpen.value = true
  try {
    const data = await api.watermark.getConfig()
    const g = data.global
    if (g) {
      wmGlobal.value = {
        text: g.text ?? 'YQ Wire Mesh',
        color: g.color ?? '#000000',
        opacity: g.opacity != null ? Number(g.opacity) : 0.25,
        fontScale: g.fontScale != null ? Number(g.fontScale) : 0.05,
        mode: g.mode ?? 'tile',
        angle: g.angle ?? -30,
        spacing: g.spacing ?? 3,
        enabled: Boolean(g.enabled),
      }
    }
    wmModules.value = (data.modules ?? []).map((m: any) => {
      const c = m.config
      const item = {
        moduleCode: m.moduleCode,
        moduleName: m.moduleName,
        watermarkEnabled: Boolean(m.watermarkEnabled),
        toggling: false,
        savedSnapshot: '',
        text: c?.text ?? wmGlobal.value.text,
        color: c?.color ?? wmGlobal.value.color,
        opacity: c?.opacity != null ? Number(c.opacity) : wmGlobal.value.opacity,
        fontScale: c?.fontScale != null ? Number(c.fontScale) : wmGlobal.value.fontScale,
        mode: c?.mode ?? wmGlobal.value.mode,
        angle: c?.angle ?? wmGlobal.value.angle,
        spacing: c?.spacing ?? wmGlobal.value.spacing,
      }
      item.savedSnapshot = paramSignature(item)
      return item
    })
  } catch (err: any) {
    wmError.value = '加载水印配置失败: ' + err.message
  }
  await refreshRegenStatus()
}

function closeWatermark() {
  watermarkOpen.value = false
  wmError.value = ''
  wmSuccess.value = ''
  stopPolling()
}

async function refreshRegenStatus() {
  try {
    wmRegen.value = await api.watermark.regenStatus()
  } catch {
    wmRegen.value = null
  }
}

function stopPolling() {
  if (wmPollTimer !== null) {
    window.clearTimeout(wmPollTimer)
    wmPollTimer = null
  }
  wmPollCount = 0
}

/** 保存后轮询重生成进度：运行中持续刷新，结束（finishedAt 变化）即停 */
function startPolling(previousFinishedAt?: string | null) {
  stopPolling()
  const poll = async () => {
    wmPollCount++
    await refreshRegenStatus()
    const s = wmRegen.value
    if (!s) {
      if (wmPollCount < 10) wmPollTimer = window.setTimeout(poll, 1500)
      return
    }
    if (s.running) {
      wmPollTimer = window.setTimeout(poll, 1500)
      return
    }
    const changed = s.finishedAt && s.finishedAt !== previousFinishedAt
    if (!changed && wmPollCount < 20) {
      wmPollTimer = window.setTimeout(poll, 1500)
      return
    }
    wmPollTimer = null
  }
  wmPollTimer = window.setTimeout(poll, 800)
}

function paramSignature(m: any) {
  return JSON.stringify([m.text, m.color, m.opacity, m.fontScale, m.mode, m.angle, m.spacing])
}

function isParamsDirty(m: any) {
  return paramSignature(m) !== m.savedSnapshot
}

/** 开关控制是否生效：切换后立即持久化并按新状态重生成，不依赖保存按钮 */
async function onModuleToggle(m: any) {
  if (m.toggling) return
  const target = Boolean(m.watermarkEnabled)
  m.toggling = true
  wmError.value = ''
  wmSuccess.value = ''
  const previousFinishedAt = wmRegen.value?.finishedAt ?? null
  try {
    await api.watermark.setModuleEnabled(m.moduleCode, target)
    m.savedSnapshot = paramSignature(m)
    wmSuccess.value = target
      ? `已开启「${m.moduleName}」水印，正在更新已有图片…`
      : `已关闭「${m.moduleName}」水印，正在恢复原图…`
    startPolling(previousFinishedAt)
  } catch (err: any) {
    m.watermarkEnabled = !target
    wmError.value = '切换失败: ' + err.message
  } finally {
    m.toggling = false
  }
}

async function saveModuleConfig(m: any) {
  wmSaving.value = true
  wmError.value = ''
  wmSuccess.value = ''
  const previousFinishedAt = wmRegen.value?.finishedAt ?? null
  try {
    await api.watermark.saveModule(m.moduleCode, {
      text: m.text,
      color: m.color,
      opacity: m.opacity,
      fontScale: m.fontScale,
      mode: m.mode,
      angle: m.angle,
      spacing: m.spacing,
      enabled: m.watermarkEnabled,
    })
    m.watermarkEnabled = Boolean(m.watermarkEnabled)
    m.savedSnapshot = paramSignature(m)
    wmSuccess.value = `已保存「${m.moduleName}」参数，正在按新参数更新已有图片…`
    startPolling(previousFinishedAt)
  } catch (err: any) {
    wmError.value = '保存失败: ' + err.message
  } finally {
    wmSaving.value = false
  }
}

async function manualRegenerate() {
  wmError.value = ''
  wmSuccess.value = ''
  const previousFinishedAt = wmRegen.value?.finishedAt ?? null
  try {
    await api.watermark.regenerate()
    wmSuccess.value = '已开始重新生成已有图片…'
    startPolling(previousFinishedAt)
  } catch (err: any) {
    wmError.value = '触发失败: ' + err.message
  }
}

function onPickImage(url: string) {
  form.value.imageUrl = url
  pickerVisible.value = false
}

async function save() {
  saving.value = true
  saveError.value = ''
  saveSuccess.value = false
  try {
    if (!form.value.imageUrl) {
      saveError.value = '请先上传图片'
      saving.value = false
      return
    }
    form.value.type = modalType.value
    if (editing.value?.id) {
      await api.factoryImages.update(editing.value.id, form.value)
    } else {
      await api.factoryImages.create(form.value)
    }
    saveSuccess.value = true
    await load()
    setTimeout(() => closeModal(), 900)
  } catch (err: any) {
    saveError.value = '保存失败: ' + err.message
  } finally {
    saving.value = false
  }
}

function requestDelete(img: any) {
  deleteTarget.value = img
}

async function doDelete() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    await api.factoryImages.delete(deleteTarget.value.id)
    deleteTarget.value = null
    await load()
  } catch (err: any) {
    alert('删除失败: ' + err.message)
  } finally {
    deleting.value = false
  }
}

function preview(url: string) {
  previewImg.value = url
}

onMounted(() => {
  load()
  loadAllImages()
})

watch(tab, (t) => {
  if (t === 'all') loadAllImages()
})

watch(allFilter, () => {
  allPage.value = 1
})

watch(allPages, (p) => {
  if (allPage.value > p) allPage.value = p
})

watch(cleanupRange, () => {
  if (cleanupOpen.value && !cleanupResult.value) loadCleanupPreview()
})
</script>

<style scoped>
.image-page { min-width: 0; }
.tabs { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: var(--r-sm); }
.block-tab { height: 30px; padding: 0 14px; border-radius: var(--r-xs); font-size: 12.5px; color: var(--ink-muted); white-space: nowrap; }
.block-tab.active { background: var(--pill-bg); color: var(--ink); font-weight: 650; box-shadow: var(--e1), var(--edge); }
.media-hint { margin: 0 0 14px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.55; }
.media-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; padding-bottom: 14px; }
.media-grid.is-logo { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.media-card { display: flex; flex-direction: column; min-width: 0; padding: 10px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface); }
.media-thumb { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 4 / 3; padding: 0; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-muted); overflow: hidden; cursor: zoom-in; }
.media-thumb.is-round { aspect-ratio: 1 / 1; border-radius: 50%; }
.media-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.media-thumb.is-round img { object-fit: contain; padding: 16px; }
.media-empty { color: var(--ink-muted); font-size: 12px; }
.media-body { display: flex; flex-direction: column; gap: 7px; padding: 9px 2px 0; min-width: 0; }
.media-title { overflow: hidden; color: var(--ink); font-size: 12.5px; font-weight: 650; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }
.media-tags { display: flex; flex-wrap: wrap; gap: 4px; }
.media-tag { padding: 1px 7px; border: 1px solid var(--line); border-radius: 999px; color: var(--ink-muted); font-size: 11px; white-space: nowrap; }
.media-tag.is-blue { border-color: #c6d7f3; background: var(--blue-soft); color: var(--blue); }
.media-tag.is-green { border-color: #cbe9b8; background: #f0f9e9; color: #4b8b22; }
.media-actions { display: flex; gap: 6px; padding: 9px 0 2px; margin-top: auto; }
.media-actions .a-btn { flex: 1; }
.all-title { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-width: 0; }
.all-title .media-title { flex: 1; }
.link-btn { flex: none; padding: 0; border: 0; background: none; color: var(--blue); font-size: 11.5px; cursor: pointer; }
.ref-tags { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.media-subhead { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin: 8px 0 0; padding-top: 16px; border-top: 1px solid var(--line); }
.media-subhead h3 { margin: 0 0 4px; font-size: 13px; }
.chip-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
.chip { height: 28px; padding: 0 12px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); color: var(--ink-muted); font-size: 12px; cursor: pointer; }
.chip.active { border-color: var(--blue); background: var(--blue-soft); color: var(--blue); font-weight: 650; }
.cleanup-range { display: flex; flex-direction: column; gap: 8px; margin: 12px 0 14px; }
.cleanup-summary { margin-bottom: 8px; color: var(--ink); font-size: 13px; }
.cleanup-list { max-height: 220px; margin: 4px 0 0; padding: 0; overflow: auto; list-style: none; }
.cleanup-list li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--line); color: var(--ink-muted); font-size: 12px; }
.cleanup-name { flex: 1; min-width: 0; overflow: hidden; color: var(--ink); text-overflow: ellipsis; white-space: nowrap; }
.cleanup-err { flex: 1; min-width: 0; color: var(--danger); text-align: right; word-break: break-all; }
.trash-list { margin: 0; padding: 0; list-style: none; }
.trash-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.trash-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; color: var(--ink-muted); font-size: 12px; }
.trash-meta strong { color: var(--ink); font-size: 12.5px; }
.picker-row { display: flex; align-items: center; gap: 10px; margin-top: 8px; flex-wrap: wrap; }
.form-preview { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
.form-preview img { width: 100%; min-height: 120px; max-height: 200px; object-fit: contain; border: 1px solid var(--line); border-radius: var(--r-sm); background: var(--surface-muted); }
.a-check { display: flex; align-items: center; gap: 8px; color: var(--ink); font-size: 12.5px; cursor: pointer; }
.a-check input { width: 16px; height: 16px; accent-color: var(--blue); }
.preview-overlay { position: fixed; inset: 0; z-index: 400; display: flex; align-items: center; justify-content: center; background: rgba(12, 20, 33, .88); cursor: zoom-out; }
.preview-full { max-width: 92vw; max-height: 92vh; border-radius: var(--r-sm); }
.wm-hint { margin-bottom: 12px; color: var(--ink-muted); font-size: 12.5px; line-height: 1.6; }
.field { min-width: 0; margin-bottom: 10px; }
.field label { display: block; margin-bottom: 4px; color: var(--ink-muted); font-size: 12px; font-weight: 600; }
.field input:not([type="range"]):not([type="color"]), .field select { width: 100%; height: 34px; padding: 0 10px; border: 1px solid var(--line); border-radius: var(--r-xs); background: var(--surface); color: var(--ink); font-size: 12.5px; }
.field input[type="range"] { width: 100%; accent-color: var(--blue); }
.wm-module-card { padding: 14px 16px; margin-bottom: 14px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--surface-muted); }
.wm-module-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.wm-toggle-row { display: flex; align-items: center; gap: 10px; color: var(--ink); font-size: 13px; font-weight: 650; cursor: pointer; }
.toggle { display: inline-block; flex: 0 0 auto; cursor: pointer; }
.toggle input { display: none; }
.toggle .slider { position: relative; display: block; width: 36px; height: 20px; border-radius: 10px; background: #c9d0da; transition: .2s; }
.toggle .slider::before { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: .2s; }
.toggle input:checked + .slider { background: var(--blue); }
.toggle input:checked + .slider::before { transform: translateX(16px); }
.wm-module-body { padding-left: 24px; }
.wm-row { display: flex; gap: 16px; }
.wm-row .a-field { flex: 1; min-width: 0; }
.wm-color { width: 64px; height: 34px; padding: 2px; border: 1px solid var(--line); border-radius: var(--r-xs); cursor: pointer; }
.wm-pending { margin-left: auto; padding: 1px 6px; border: 1px solid #ffe58f; border-radius: 3px; background: #fffbe6; color: #d48806; font-size: 11.5px; font-weight: 500; }
.wm-success { margin-top: 12px; padding: 8px 12px; border: 1px solid #c2e7b0; border-radius: var(--r-xs); background: #f0f9eb; color: #389e0d; font-size: 12.5px; }
.wm-regen { margin-top: 10px; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r-xs); background: var(--surface-muted); color: var(--ink-muted); font-size: 12.5px; }
.wm-regen-line { line-height: 1.6; }
.wm-regen-errors { margin-top: 6px; color: var(--danger); }
.wm-link { margin-top: 6px; padding: 0; border: 0; background: none; color: var(--blue); font-size: 12.5px; text-decoration: underline; cursor: pointer; }
.wm-missing-list { max-height: 160px; margin: 8px 0 0; padding-left: 18px; overflow: auto; color: var(--ink-muted); font-size: 12px; }
.wm-missing-list li { line-height: 1.6; word-break: break-all; }
@media (max-width: 1400px) { .media-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } .media-grid.is-logo { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
@media (max-width: 900px) { .media-grid, .media-grid.is-logo { grid-template-columns: repeat(2, minmax(0, 1fr)); } .wm-row { flex-direction: column; gap: 10px; } .wm-module-body { padding-left: 0; } }
@media (max-width: 560px) { .media-grid, .media-grid.is-logo { grid-template-columns: 1fr; } }
</style>


