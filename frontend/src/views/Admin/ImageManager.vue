<template>
  <div class="page">
    <div class="page-header">
      <div class="header">
        <h1>图片管理</h1>
        <button v-if="canWatermark" class="btn-wm" @click="openWatermark">水印设置</button>
      </div>
      <div class="tabs">
      <button :class="{ active: tab === 'factory' }" @click="tab = 'factory'">工厂图片</button>
      <button :class="{ active: tab === 'logo' }" @click="tab = 'logo'">导航 Logo</button>
      <button :class="{ active: tab === 'home-block' }" @click="tab = 'home-block'">首页图片</button>
      <button :class="{ active: tab === 'page-hero' }" @click="tab = 'page-hero'">页面单图</button>
      <button :class="{ active: tab === 'all' }" @click="tab = 'all'">所有图片</button>
      </div>
    </div>

    <div class="page-body">


    <!-- 工厂图片 -->
    <div v-if="tab === 'factory'" class="section">
      <div class="section-header">
        <h2>工厂图片</h2>
        <button v-if="canCreate" @click="openModal('factory')" class="btn-add">+ 添加图片</button>
      </div>
      <p class="hint">比例建议 4:3（560×420），点击可放大查看原图。</p>
      <div class="list">
        <div v-for="img in pagedFactory" :key="img.id" class="row">
          <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
          <span v-else class="thumb empty">未上传</span>
          <span class="caption">{{ img.caption || '（无说明）' }}</span>
          <span class="meta">排序: {{ img.sort }}<template v-if="img.showOnHome !== false"> · 首页展示</template><template v-if="img.showOnFactory"> · 工厂页展示</template></span>
          <button v-if="canEdit" @click="openModal('factory', img)" class="btn-edit">编辑</button>
          <button v-if="canDelete" @click="requestDelete(img)" class="btn-del">删除引用</button>
        </div>
        <div v-if="!factoryImages.length" class="empty-row">暂无图片</div>
      </div>
      <PaginationBar :page="factoryPage" :pages="factoryPages" :total="factoryImages.length" @prev="factoryPrev" @next="factoryNext" />
    </div>

    <!-- 导航 Logo -->
    <div v-if="tab === 'logo'" class="section">
      <div class="section-header">
        <h2>导航 Logo</h2>
        <button v-if="canCreate" @click="openModal('logo')" class="btn-add">+ 上传 Logo</button>
      </div>
      <p class="hint">透明 PNG，高度 ≥96px；前台按高度 48px 等比缩放，宽度自适应。</p>
      <div class="list">
        <div v-for="img in pagedLogo" :key="img.id" class="row">
          <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" style="border-radius: 50%;" @click="preview(img.imageUrl)" />
          <span v-else class="thumb empty">未上传</span>
          <span class="meta">排序: {{ img.sort }}</span>
          <button v-if="canEdit" @click="openModal('logo', img)" class="btn-edit">编辑</button>
          <button v-if="canDelete" @click="requestDelete(img)" class="btn-del">删除引用</button>
        </div>
        <div v-if="!logoImages.length" class="empty-row">暂无 Logo</div>
      </div>
      <PaginationBar :page="logoPage" :pages="logoPages" :total="logoImages.length" @prev="logoPrev" @next="logoNext" />
    </div>

    <!-- 首页图片（首页所有区块的图统一在此维护） -->
    <div v-if="tab === 'home-block'" class="section">
      <div class="section-header">
        <h2>首页图片</h2>
      </div>
      <p class="hint">首页所有图片都在这一个页签里维护，按区块分组；改哪一块就找对应分组。</p>

      <div class="img-group">
        <h3>首屏大图（轮播）</h3>
        <p class="hint">建议 1920×640（宽屏 3:1），铺满裁切；窄屏两侧裁切，主体请居中。一张都没配时，会自动使用「页面单图 → 首页大图」那张。</p>
        <button v-if="canCreate" class="btn-add" @click="openModal('home-block', null, 'home-slide')">+ 添加首屏大图</button>
        <div class="list">
          <div v-for="img in homeSlides" :key="img.id" class="row">
            <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
            <span v-else class="thumb empty">未上传</span>
            <span class="caption">{{ img.title || img.caption || '首屏大图' }}</span>
            <span class="meta">排序 {{ img.sort }}<template v-if="img.enabled === false"> · 已停用</template></span>
            <button v-if="canEdit" class="btn-edit" @click="openModal('home-block', img)">编辑</button>
            <button v-if="canDelete" class="btn-del" @click="requestDelete(img)">删除引用</button>
          </div>
          <div v-if="!homeSlides.length" class="empty-row">暂无首屏大图，当前使用「页面单图 → 首页大图」兜底</div>
        </div>
      </div>

      <div class="img-group">
        <h3>About 区配图</h3>
        <p class="hint">建议 1600×1200（4:3），整块背景铺满裁切（宽屏上下轻微裁切）；左侧有白色文字遮罩，主体请靠右。</p>
        <button v-if="canCreate" class="btn-add" @click="openModal('home-img')">+ 添加 About 区配图</button>
        <div class="list">
          <div v-for="img in homeAboutImages" :key="img.id" class="row">
            <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
            <span v-else class="thumb empty">未上传</span>
            <span class="caption">{{ img.caption || 'About 区配图' }}</span>
            <span class="meta">排序 {{ img.sort }}</span>
            <button v-if="canEdit" class="btn-edit" @click="openModal('home-img', img)">编辑</button>
            <button v-if="canDelete" class="btn-del" @click="requestDelete(img)">删除引用</button>
          </div>
          <div v-if="!homeAboutImages.length" class="empty-row">暂无配图</div>
        </div>
      </div>

      <div class="img-group">
        <h3>3 张产品卡</h3>
        <p class="hint">建议 900×675（4:3）；标题、副标题、点击跳转也在编辑弹窗里填。</p>
        <button v-if="canCreate" class="btn-add" @click="openModal('home-block', null, 'home-featured')">+ 添加产品卡</button>
        <div class="list">
          <div v-for="img in homeFeatured" :key="img.id" class="row">
            <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
            <span v-else class="thumb empty">未上传</span>
            <span class="caption">{{ img.title || img.caption || '产品卡' }}</span>
            <span class="meta">排序 {{ img.sort }}<template v-if="img.linkUrl"> · {{ img.linkUrl }}</template></span>
            <button v-if="canEdit" class="btn-edit" @click="openModal('home-block', img)">编辑</button>
            <button v-if="canDelete" class="btn-del" @click="requestDelete(img)">删除引用</button>
          </div>
          <div v-if="!homeFeatured.length" class="empty-row">暂无产品卡图片（前台显示默认文案与占位块）</div>
        </div>
      </div>

      <div class="img-group">
        <h3>5 张行业应用</h3>
        <p class="hint">建议 900×810（约 10:9）；按 4:3 上传会轻微裁切，卡片标题在编辑弹窗里填。</p>
        <button v-if="canCreate" class="btn-add" @click="openModal('home-block', null, 'home-application')">+ 添加行业应用图</button>
        <div class="list">
          <div v-for="img in homeApplications" :key="img.id" class="row">
            <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
            <span v-else class="thumb empty">未上传</span>
            <span class="caption">{{ img.title || img.caption || '行业应用' }}</span>
            <span class="meta">排序 {{ img.sort }}</span>
            <button v-if="canEdit" class="btn-edit" @click="openModal('home-block', img)">编辑</button>
            <button v-if="canDelete" class="btn-del" @click="requestDelete(img)">删除引用</button>
          </div>
          <div v-if="!homeApplications.length" class="empty-row">暂无行业应用图（前台显示默认文案与占位块）</div>
        </div>
      </div>

      <div class="img-group">
        <h3>合作伙伴 Logo</h3>
        <p class="hint">透明 PNG/WebP，建议高度 ≥58px（前台按最大高度 58px 等比缩放，宽度自适应）。</p>
        <button v-if="canCreate" class="btn-add" @click="openModal('home-block', null, 'home-partner')">+ 添加 Logo</button>
        <div class="list">
          <div v-for="img in homePartners" :key="img.id" class="row">
            <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
            <span v-else class="thumb empty">未上传</span>
            <span class="caption">{{ img.title || img.caption || '合作 Logo' }}</span>
            <span class="meta">排序 {{ img.sort }}</span>
            <button v-if="canEdit" class="btn-edit" @click="openModal('home-block', img)">编辑</button>
            <button v-if="canDelete" class="btn-del" @click="requestDelete(img)">删除引用</button>
          </div>
          <div v-if="!homePartners.length" class="empty-row">暂无合作 Logo</div>
        </div>
      </div>

      <div class="img-group">
        <h3>工厂展示（首页 4 张）</h3>
        <p class="hint">首页取「工厂图片」中勾选了“在首页展示”的图片，按排序取前 4 张。</p>
        <button class="btn-add" @click="tab = 'factory'">去「工厂图片」维护</button>
      </div>
    </div>

    <!-- 页面单图（各页顶部大图 / Contact 地图） -->
    <div v-if="tab === 'page-hero'" class="section">
      <div class="section-header">
        <h2>页面单图</h2>
        <button v-if="canCreate" class="btn-add" @click="openModal('page-hero')">+ 添加页面大图</button>
      </div>
      <p class="hint">一个页面一张的图片：各页顶部大图、Contact 页地图。首页轮播为空时会用「首页大图」兜底。</p>
      <div class="list">
        <div v-for="img in pageHeroImages" :key="img.id" class="row">
          <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
          <span v-else class="thumb empty">未上传</span>
          <span class="caption">{{ getPageLabel(img.page) }}</span>
          <span class="meta">排序 {{ img.sort }}</span>
          <button v-if="canEdit" class="btn-edit" @click="openModal('page-hero', img)">编辑</button>
          <button v-if="canDelete" class="btn-del" @click="requestDelete(img)">删除引用</button>
        </div>
        <div v-if="!pageHeroImages.length" class="empty-row">暂无页面大图</div>
      </div>

      <div class="img-group">
        <h3>Contact 页地图</h3>
        <p class="hint">建议 1200×900（4:3），用于 Contact 页右侧地图区域，铺满裁切。</p>
        <button v-if="canCreate" class="btn-add" @click="openModal('contact-map')">+ 添加地图图</button>
        <div class="list">
          <div v-for="img in contactMapImages" :key="img.id" class="row">
            <img v-if="img.imageUrl" :src="img.imageUrl" class="thumb" @click="preview(img.imageUrl)" />
            <span v-else class="thumb empty">未上传</span>
            <span class="caption">{{ img.caption || 'Contact 地图' }}</span>
            <span class="meta">排序 {{ img.sort }}</span>
            <button v-if="canEdit" class="btn-edit" @click="openModal('contact-map', img)">编辑</button>
            <button v-if="canDelete" class="btn-del" @click="requestDelete(img)">删除引用</button>
          </div>
          <div v-if="!contactMapImages.length" class="empty-row">暂无地图图</div>
        </div>
      </div>
    </div>

    <!-- 所有图片 -->
    <div v-if="tab === 'all'" class="section">
      <div class="section-header">
        <h2>所有图片</h2>
        <button v-if="canCreate" @click="allFileInput?.click()" class="btn-add">+ 上传图片</button>
      </div>
      <p class="hint">统一图片库，标注每张图被站内哪些位置引用；未被引用的可删除。</p>
      <div class="filter-bar">
        <button v-for="f in allFilters" :key="f.key"
          :class="{ active: allFilter === f.key }" @click="allFilter = f.key">{{ f.label }}</button>
      </div>
      <input type="file" accept="image/*" ref="allFileInput" @change="onAllFileSelect" style="display:none" />
      <div class="grid">
        <div v-for="img in pagedAllImages" :key="img.url" class="card">
          <img v-if="img.url" :src="img.url" class="card-thumb" @click="preview(img.url)" />
          <div class="card-body">
            <div class="card-caption">
              <span class="caption-text">{{ img.name }}</span>
              <button v-if="canRename" class="btn-rename" @click="openRename(img)">重命名</button>
            </div>
            <div class="card-foot">
              <button v-if="canCopyLink" class="btn-edit" @click="copyImageLink(img.url)">{{ copiedUrl === img.url ? '已复制' : '复制链接' }}</button>
              <button v-if="canDeleteFile && !img.used" class="btn-del" @click="requestDeleteUnused(img)">删除文件</button>
              <div v-else class="card-refs">
                <span v-for="r in img.references" :key="r.label" class="ref-tag">{{ r.label }}</span>
              </div>
            </div>
          </div>
        </div>
        <div v-if="!pagedAllImages.length" class="empty-row">暂无图片</div>
      </div>
      <PaginationBar :page="allPage" :pages="allPages" :total="filteredAllImages.length" @prev="allPrev" @next="allNext" />
    </div>
    </div>

    <!-- 弹窗 -->
    <div v-if="modalOpen" class="modal-overlay" @click.self="closeModal">
      <div class="modal form-modal">
        <div class="modal-header">
          <h2>{{ modalTitle }}</h2>
        </div>
        <div class="modal-body">
        <!-- Logo 专用 -->
        <template v-if="modalType === 'logo'">
          <div class="field">
            <label>Logo 图片</label>
            <input type="file" accept="image/*" @change="onFileSelect" />
            <button class="btn-picker" @click="pickerVisible = true">从图片库选择</button>
            <div v-if="form.imageUrl" class="preview-wrap">
              <img :src="form.imageUrl" class="preview" />
              <p class="size-hint">透明 PNG，高度 ≥96px；前台按高度 48px 等比缩放，宽度自适应</p>
            </div>
          </div>
          <label class="checkbox-row">
            <span class="checkbox-label">在工厂实景页面展示</span>
            <input v-model="form.showOnFactory" type="checkbox" class="checkbox-input" />
          </label>
        </template>

        <!-- 工厂图片 -->
        <template v-if="modalType === 'factory'">
          <div class="field">
            <label>工厂图片</label>
            <input type="file" accept="image/*" @change="onFileSelect" />
            <button class="btn-picker" @click="pickerVisible = true">从图片库选择</button>
            <div v-if="form.imageUrl" class="preview-wrap">
              <img :src="form.imageUrl" class="preview" />
              <p class="size-hint">推荐 560×420 (4:3)，点击可放大查看</p>
            </div>
          </div>
          <div class="field"><label>说明文字</label><input v-model="form.caption" placeholder="如：Production Workshop" /></div>
          <div class="field"><label>排序</label><input v-model.number="form.sort" type="number" /></div>
          <label class="checkbox-row">
            <span class="checkbox-label">在工厂实景页面展示</span>
            <input v-model="form.showOnFactory" type="checkbox" class="checkbox-input" />
          </label>
          <label class="checkbox-row">
            <span class="checkbox-label">在首页工厂展示区展示（首页取前 4 张）</span>
            <input v-model="form.showOnHome" type="checkbox" class="checkbox-input" />
          </label>
        </template>

        <!-- 首页配图 -->
        <template v-if="modalType === 'home-img'">
          <div class="field">
            <label>配图图片</label>
            <input type="file" accept="image/*" @change="onFileSelect" />
            <button class="btn-picker" @click="pickerVisible = true">从图片库选择</button>
            <p class="size-hint">建议 1600×1200（4:3），铺满裁切（宽屏上下轻微裁切）；左侧有白色文字遮罩，主体请靠右</p>
            <div v-if="form.imageUrl" class="preview-wrap">
              <img :src="form.imageUrl" class="preview" />
            </div>
          </div>
          <div class="field">
            <label>配图类型</label>
            <select v-model="form.page">
              <option value="about">首页 About 配图</option>
            </select>
          </div>
          <div class="field"><label>说明文字</label><input v-model="form.caption" placeholder="可选" /></div>
          <label class="checkbox-row">
            <span class="checkbox-label">在工厂实景页面展示</span>
            <input v-model="form.showOnFactory" type="checkbox" class="checkbox-input" />
          </label>
        </template>

        <!-- 首页模块图 -->
        <template v-if="modalType === 'home-block'">
          <div class="field">
            <label>模块图片</label>
            <input type="file" accept="image/*" @change="onFileSelect" />
            <button class="btn-picker" @click="pickerVisible = true">从图片库选择</button>
            <div v-if="form.imageUrl" class="preview-wrap">
              <img :src="form.imageUrl" class="preview" />
            </div>
          </div>
          <div class="field">
            <label>模块类型</label>
            <select v-model="form.type">
              <option value="home-slide">首屏大图（1920×640，宽屏 3:1）</option>
              <option value="home-featured">3 张产品卡（4:3）</option>
              <option value="home-application">5 张行业应用（约 10:9，建议 900×810）</option>
              <option value="home-partner">合作伙伴 Logo（透明 PNG/WebP）</option>
            </select>
          </div>
          <div class="field"><label>标题</label><input v-model="form.title" maxlength="200" placeholder="可选" /></div>
          <div class="field"><label>副标题 / 描述</label><input v-model="form.subtitle" maxlength="300" placeholder="可选" /></div>
          <div class="field"><label>链接 URL</label><input v-model="form.linkUrl" maxlength="500" placeholder="如 /products 或 https://..." /></div>
          <div class="field"><label>排序</label><input v-model.number="form.sort" type="number" /></div>
          <label class="checkbox-row">
            <span class="checkbox-label">启用</span>
            <input v-model="form.enabled" type="checkbox" class="checkbox-input" />
          </label>
        </template>

        <!-- 页面背景图 -->
        <template v-if="modalType === 'page-hero'">
          <div class="field">
            <label>背景图片</label>
            <input type="file" accept="image/*" @change="onFileSelect" />
            <button class="btn-picker" @click="pickerVisible = true">从图片库选择</button>
            <div v-if="form.imageUrl" class="preview-wrap">
              <img :src="form.imageUrl" class="preview" />
              <p class="size-hint">{{ pageHeroHint }}</p>
            </div>
          </div>
          <div class="field">
            <label>关联页面</label>
            <select v-model="form.page">
              <option value="home">首页大图（轮播为空时使用）</option>
              <option value="about">About 页顶部大图</option>
            </select>
          </div>
          <div class="field"><label>说明文字</label><input v-model="form.caption" placeholder="可选" /></div>
          <div class="field"><label>排序</label><input v-model.number="form.sort" type="number" /></div>
        </template>

        <!-- Contact 地图 -->
        <template v-if="modalType === 'contact-map'">
          <div class="field">
            <label>地图图片</label>
            <input type="file" accept="image/*" @change="onFileSelect" />
            <button class="btn-picker" @click="pickerVisible = true">从图片库选择</button>
            <div v-if="form.imageUrl" class="preview-wrap">
              <img :src="form.imageUrl" class="preview" />
              <p class="size-hint">推荐 1200×900 (4:3)</p>
            </div>
          </div>
          <div class="field"><label>说明文字</label><input v-model="form.caption" placeholder="可选" /></div>
          <div class="field"><label>排序</label><input v-model.number="form.sort" type="number" /></div>
        </template>

        <div v-if="saveError" class="save-error">{{ saveError }}</div>
        <div v-if="saveSuccess" class="save-success">已保存，网站将在约 2-10 分钟内自动更新</div>
        </div>
        <div class="modal-footer">
        <div class="actions">
          <button @click="save" class="btn-save" :disabled="saving">{{ saving ? '保存中...' : '保存' }}</button>
          <button @click="closeModal" class="btn-cancel">取消</button>
        </div>
        </div>
      </div>
    </div>

    <!-- 删除确认 -->
    <ConfirmDialog
      :visible="!!deleteTarget"
      title="删除图片引用"
      :message="`确定要删除该图片在当前页签的引用吗？图片文件仍保留在「所有图片」中，可在那里删除文件。`"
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

    <!-- 重命名弹窗 -->
    <div v-if="renameTarget" class="modal-overlay" @click.self="closeRename">
      <div class="modal rename-modal">
        <h2>重命名图片</h2>
        <div class="field">
          <label>图片名称</label>
          <input v-model="renameName" maxlength="100" placeholder="请输入新的图片名称"
                 @keyup.enter="submitRename" />
        </div>
        <div v-if="renameError" class="save-error">{{ renameError }}</div>
        <div class="actions">
          <button @click="submitRename" class="btn-save" :disabled="renaming">
            {{ renaming ? '保存中...' : '确定' }}
          </button>
          <button @click="closeRename" class="btn-cancel">取消</button>
        </div>
      </div>
    </div>

    <!-- 水印设置弹窗 -->
    <div v-if="watermarkOpen" class="modal-overlay" @click.self="closeWatermark">
      <div class="modal form-modal watermark-modal">
        <div class="modal-header">
          <h2>水印设置</h2>
        </div>
        <div class="modal-body">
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
                    <input type="color" v-model="m.color" class="wm-color" />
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
                    </select>
                  </div>
                </div>
                <div class="wm-row">
                  <div class="field">
                    <label>旋转角度 {{ m.angle }}°</label>
                    <input type="range" min="-90" max="90" step="5" v-model.number="m.angle" />
                  </div>
                  <div class="field">
                    <label>平铺间距 {{ m.spacing }} 倍字号</label>
                    <input type="range" min="0" max="10" step="1" v-model.number="m.spacing" />
                  </div>
                </div>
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
        <div class="modal-footer">
          <div class="actions">
            <button class="btn-cancel" :disabled="wmRegenRunning" @click="manualRegenerate">
              {{ wmRegenRunning ? '更新中...' : '重新生成已有图片' }}
            </button>
            <button @click="closeWatermark" class="btn-cancel">关闭</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 图片预览 -->
    <div v-if="previewImg" class="preview-overlay" @click="previewImg = null">
      <img :src="previewImg" class="preview-full" />
    </div>

    <ImagePicker
      :visible="pickerVisible"
      @select="onPickImage"
      @cancel="pickerVisible = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { api, IMAGE_SIZE_LIMIT_MESSAGE, MAX_IMAGE_UPLOAD_SIZE } from '../../api'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import ImagePicker from '../../components/ImagePicker.vue'
import PaginationBar from '../../components/PaginationBar.vue'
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

const ALL_PAGE_SIZE = 20

const factoryImages = ref<any[]>([])
const logoImages = ref<any[]>([])
const homeAboutImages = ref<any[]>([])
const homeBlockImages = ref<any[]>([])
const contactMapImages = ref<any[]>([])
const pageHeroImages = ref<any[]>([])

const allImages = ref<any[]>([])
const allFilter = ref('all')
const allPage = ref(1)
const allFileInput = ref<HTMLInputElement | null>(null)
const unusedDeleteTarget = ref<any>(null)
const unusedDeleting = ref(false)
const copiedUrl = ref('')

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

const { page: factoryPage, pages: factoryPages, paged: pagedFactory, prev: factoryPrev, next: factoryNext, reset: factoryReset } = usePagination(factoryImages, 20)
const { page: logoPage, pages: logoPages, paged: pagedLogo, prev: logoPrev, next: logoNext, reset: logoReset } = usePagination(logoImages, 20)

const modalTitle = computed(() => {
  const titles: Record<string, string> = {
    'factory': editing.value?.id ? '编辑工厂图片' : '添加工厂图片',
    'logo': editing.value?.id ? '编辑 Logo' : '上传 Logo',
    'home-img': editing.value?.id ? '编辑 About 区配图' : '添加 About 区配图',
    'home-block': editing.value?.id ? '编辑首页图片' : '添加首页图片',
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
    : '建议 1920×640（宽屏 3:1），铺满裁切，主体请居中；首页轮播为空时使用'
)

const homeSlides = computed(() => homeBlockImages.value.filter((i: any) => i.type === 'home-slide'))
const homeFeatured = computed(() => homeBlockImages.value.filter((i: any) => i.type === 'home-featured'))
const homeApplications = computed(() => homeBlockImages.value.filter((i: any) => i.type === 'home-application'))
const homePartners = computed(() => homeBlockImages.value.filter((i: any) => i.type === 'home-partner'))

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
    homeAboutImages.value = all.filter((i: any) => i.type === 'home-img' && i.page === "about")
    homeBlockImages.value = all.filter((i: any) => ['home-slide', 'home-featured', 'home-application', 'home-partner'].includes(i.type))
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

function openModal(type: string, img?: any, presetType?: string) {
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
      page: img.page ?? (type === 'home-img' ? 'about' : 'home'),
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
      page: type === 'home-img' ? 'about' : 'home',
      type: type === 'home-block' ? (presetType || 'home-featured') : type,
      showOnFactory: false,
      showOnHome: true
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
    'home-img': 'home',
    'home-block': 'home',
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
    if (modalType.value !== 'home-block') {
      form.value.type = modalType.value
    }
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
</script>

<style scoped>
.page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; }
.page-header { flex-shrink: 0; background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 24px; }
.page-header .header { margin-bottom: 0; }
.page-header .tabs { margin-bottom: 0; }
.page-body { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 24px 24px; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
h1 { font-size: 22px; }
.tabs { display: flex; gap: 8px; margin-bottom: 24px; border-bottom: 1px solid var(--yq-gray-200); padding-bottom: 0; }
.tabs button { padding: 10px 20px; border: none; background: none; cursor: pointer; font-size: 14px; font-weight: 600; color: var(--yq-gray-600); border-bottom: 2px solid transparent; margin-bottom: -1px; transition: all 0.2s; }
.tabs button.active { color: var(--yq-red); border-bottom-color: var(--yq-red); }
.section { background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 20px; margin-bottom: 24px; }
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.section-header h2 { font-size: 16px; margin: 0; }
.hint { font-size: 12px; color: #888; margin-bottom: 16px; }
.btn-add { background: var(--yq-red); color: #fff; border: none; padding: 8px 16px; border-radius: 4px; font-size: 13px; cursor: pointer; }
.list { background: #fff; border: 1px solid var(--yq-gray-200); border-radius: 6px; padding: 8px; }
.row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 4px; font-size: 14px; }
.row:hover { background: var(--yq-gray-50); }
.thumb { width: 80px; height: 60px; border-radius: 4px; object-fit: cover; flex-shrink: 0; border: 1px solid var(--yq-gray-200); cursor: pointer; transition: transform 0.2s; }
.thumb:hover { transform: scale(1.05); }
.thumb.empty { display: flex; align-items: center; justify-content: center; background: var(--yq-gray-100); color: #999; font-size: 11px; }
.quality-thumb { width: 96px; height: 48px; }
.caption { flex: 1; font-weight: 600; }
.meta { font-size: 12px; color: #999; }
.btn-edit, .btn-del { padding: 4px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 12px; cursor: pointer; background: #fff; }
.btn-del { color: red; border-color: #fcc; }
.btn-picker { margin-top: 8px; padding: 5px 12px; border: 1px solid var(--yq-gray-300); border-radius: 4px; font-size: 13px; cursor: pointer; background: #fff; color: var(--yq-gray-700); }
.empty-row { text-align: center; color: #999; padding: 24px; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 100; display: flex; align-items: center; justify-content: center; }
.modal { background: #fff; padding: 24px; border-radius: 4px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15); width: 480px; max-width: 90vw; max-height: 90vh; overflow-y: auto; }
.modal h2 { margin-bottom: 16px; }
.modal.form-modal { display: flex; flex-direction: column; max-height: calc(100vh - 32px); padding: 0; overflow: visible; }
.modal.form-modal .modal-header { background: linear-gradient(180deg, #e8f0ff 0%, #f3f7ff 100%); padding: 14px 20px; flex-shrink: 0; }
.modal.form-modal .modal-header h2 { margin: 0; }
.modal.form-modal .modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 24px; }
.modal.form-modal .modal-footer { border-top: 1px solid #eef3ee; padding: 12px 20px; flex-shrink: 0; }
.modal.form-modal .modal-footer .actions { margin-top: 0; justify-content: flex-end; }
.field { margin-bottom: 12px; }
.field label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 4px; }
.field input, .field select { width: 100%; padding: 8px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 14px; }
.preview-wrap { margin-top: 8px; }
.preview { width: 100%; max-height: 220px; object-fit: cover; border-radius: 4px; margin-top: 8px; border: 1px solid #ddd; }
.size-hint { font-size: 11px; color: #888; margin-top: 4px; }
.save-error { color: red; font-size: 13px; margin-bottom: 12px; }
.save-success { color: #155724; font-size: 13px; margin-bottom: 12px; }
.actions { display: flex; gap: 8px; margin-top: 16px; }
.btn-save { background: var(--yq-red); color: #fff; border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.btn-save:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-cancel { background: var(--yq-gray-200); border: none; padding: 8px 20px; border-radius: 4px; cursor: pointer; }
.preview-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.9); z-index: 200; display: flex; align-items: center; justify-content: center; }
.preview-full { max-width: 90vw; max-height: 90vh; border-radius: 4px; }
.img-group { margin-bottom: 32px; }
.img-group:last-child { margin-bottom: 0; }
.img-group h3 { font-size: 15px; margin: 0 0 8px; color: var(--yq-gray-800); }
.checkbox-row { display: flex; align-items: center; gap: 8px; margin-top: 8px; line-height: 1; cursor: pointer; user-select: none; }
.checkbox-row { height: 20px; }
.checkbox-label { font-size: 13px; font-weight: 600; line-height: 1; color: var(--yq-gray-700); white-space: nowrap; }
.checkbox-input { display: block; flex: none; width: 16px; height: 16px; min-width: 16px; margin: 0; padding: 0; accent-color: var(--yq-red); cursor: pointer; }
.filter-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.filter-bar button { padding: 6px 14px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; cursor: pointer; background: #fff; color: var(--yq-gray-600); }
.filter-bar button.active { background: var(--yq-red); color: #fff; border-color: var(--yq-red); }
.refs { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; }
.ref-tag { font-size: 11px; padding: 2px 8px; border-radius: 3px; background: var(--yq-gray-100); color: var(--yq-gray-700); }
.ref-tag.unused { background: #fef0f0; color: red; }
/* 所有图片：4 列卡片网格，浅绿边框对齐前台媒体框配色 */
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.card { background: #fff; border: 1px solid #dce7dc; border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; transition: border-color 0.25s ease, box-shadow 0.25s ease; }
.card:hover { border-color: #c9d9cc; box-shadow: 0 8px 24px rgba(20, 40, 24, 0.08); }
.card-thumb { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; cursor: pointer; border-bottom: 1px solid #dce7dc; transition: transform 0.2s; }
.card-thumb:hover { transform: scale(1.03); }
.card-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
.card-caption { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 600; line-height: 1.3; }
.caption-text { flex: 1; min-width: 0; word-break: break-all; }
.btn-rename { flex: 0 0 auto; padding: 3px 10px; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 12px; cursor: pointer; background: #fff; color: var(--yq-gray-700); transition: color 0.2s, border-color 0.2s; }
.btn-rename:hover { color: var(--yq-red); border-color: var(--yq-red); }
.card-foot { display: flex; align-items: center; gap: 8px; margin-top: auto; }
.card-foot .btn-edit { flex: 0 0 auto; }
.card-refs { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; min-width: 0; }
.rename-modal { width: 420px; }
.btn-wm { background: #fff; border: 1px solid var(--yq-red); color: var(--yq-red); padding: 6px 14px; border-radius: 4px; font-size: 13px; font-weight: 600; cursor: pointer; }
.btn-wm:hover { background: var(--yq-red); color: #fff; }
.watermark-modal { width: 620px; }
.wm-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--yq-gray-200); margin-bottom: 16px; }
.wm-tabs button { padding: 8px 18px; border: none; background: none; cursor: pointer; font-size: 14px; font-weight: 600; color: var(--yq-gray-600); border-bottom: 2px solid transparent; margin-bottom: -1px; }
.wm-tabs button.active { color: var(--yq-red); border-bottom-color: var(--yq-red); }
.wm-form { max-width: 460px; }
.wm-row { display: flex; gap: 16px; }
.wm-row .field { flex: 1; min-width: 0; }
.wm-color { width: 60px; height: 34px; padding: 2px; border: 1px solid var(--yq-gray-200); border-radius: 4px; cursor: pointer; }
.wm-switch-label { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; color: #333; }
.wm-switch-label input { width: 16px; height: 16px; cursor: pointer; }
.wm-toggle-row { display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600; color: #333; cursor: pointer; }
.toggle { display: inline-block; cursor: pointer; flex: 0 0 auto; }
.toggle input { display: none; }
.toggle .slider { display: block; width: 36px; height: 20px; background: #ccc; border-radius: 10px; position: relative; transition: 0.3s; }
.toggle .slider::before { content: ''; position: absolute; width: 16px; height: 16px; background: #fff; border-radius: 50%; top: 2px; left: 2px; transition: 0.3s; }
.toggle input:checked + .slider { background: #52c41a; }
.toggle input:checked + .slider::before { transform: translateX(16px); }
.wm-success { margin-top: 12px; padding: 8px 12px; background: #f0f9eb; border: 1px solid #c2e7b0; border-radius: 4px; color: #389e0d; font-size: 13px; }
.wm-regen { margin-top: 10px; padding: 10px 12px; background: #fafafa; border: 1px solid var(--yq-gray-200); border-radius: 4px; font-size: 13px; color: #555; }
.wm-regen-line { line-height: 1.6; }
.wm-regen-errors { margin-top: 6px; color: #cf1322; }
.wm-link { margin-top: 6px; padding: 0; border: none; background: none; color: var(--yq-red); font-size: 13px; cursor: pointer; text-decoration: underline; }
.wm-missing-list { margin: 8px 0 0; padding-left: 18px; max-height: 160px; overflow: auto; color: #777; font-size: 12px; }
.wm-missing-list li { line-height: 1.6; word-break: break-all; }
.wm-pending { font-size: 12px; font-weight: 500; color: #d48806; background: #fffbe6; border: 1px solid #ffe58f; border-radius: 3px; padding: 1px 6px; }
.wm-hint { font-size: 13px; color: #888; margin-bottom: 12px; }
.wm-module-card { border: 1px solid var(--yq-gray-200); border-radius: 4px; padding: 14px 16px; margin-bottom: 14px; }
.wm-module-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.btn-sm { padding: 5px 14px; font-size: 13px; }
.wm-module-body { padding-left: 24px; }
</style>
