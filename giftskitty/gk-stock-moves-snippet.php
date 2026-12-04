/* Gifts Kitty – движения в склада, покупни цени, инвентаризация и месечна справка за счетоводството (само за админа) */

if ( ! defined( 'GK_STM_VER' ) ) define( 'GK_STM_VER', '1' );

if ( ! function_exists( 'gk_stm_table' ) ) {

	function gk_stm_table() { global $wpdb; return $wpdb->prefix . 'gk_stock_moves'; }
	function gk_stm_ready() { return function_exists( 'gk_st_ready' ) && gk_st_ready() && get_option( 'gk_stm_db' ) === GK_STM_VER; }

	function gk_stm_current() {
		global $wpdb;
		$out = array();
		foreach ( (array) $wpdb->get_results( 'SELECT id, qty FROM ' . gk_st_table() ) as $r ) $out[ (int) $r->id ] = (int) $r->qty;
		return $out;
	}

	/** Записва разликата между последната снимка и текущата наличност като движения. */
	function gk_stm_sync( $kind = 'adj', $ref = '', $order_id = 0, $date = '' ) {
		if ( ! gk_stm_ready() ) return;
		global $wpdb;
		$last = get_option( 'gk_stm_last' );
		$now  = gk_stm_current();
		if ( ! is_array( $last ) ) { update_option( 'gk_stm_last', $now, false ); return; }
		$date = $date ? $date : current_time( 'mysql' );
		foreach ( $now as $id => $q ) {
			$d = $q - ( isset( $last[ $id ] ) ? (int) $last[ $id ] : 0 );
			if ( ! $d ) continue;
			$k = $kind;
			if ( $kind === 'order' ) $k = $d < 0 ? 'out' : 'return';
			if ( $kind === 'save' ) $k = 'adj';
			$wpdb->insert( gk_stm_table(), array( 'item_id' => $id, 'qty' => $d, 'kind' => $k, 'ref' => mb_substr( $ref, 0, 190 ), 'order_id' => (int) $order_id, 'created' => $date, 'user_id' => get_current_user_id() ) );
		}
		update_option( 'gk_stm_last', $now, false );
	}

	/** Количество на артикула към края на дата (Y-m-d) = сегашно − движенията след нея. */
	function gk_stm_report( $from, $to ) {
		global $wpdb;
		$mt    = gk_stm_table();
		$items = gk_st_items();
		$now   = gk_stm_current();
		$after = array(); $in = array(); $out = array(); $afterFrom = array();
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT item_id, qty, created FROM $mt WHERE created >= %s", $from . ' 00:00:00' ) ) as $m ) {
			$id = (int) $m->item_id; $q = (int) $m->qty; $d = substr( $m->created, 0, 10 );
			$afterFrom[ $id ] = ( isset( $afterFrom[ $id ] ) ? $afterFrom[ $id ] : 0 ) + $q;
			if ( $d > $to ) { $after[ $id ] = ( isset( $after[ $id ] ) ? $after[ $id ] : 0 ) + $q; continue; }
			if ( $q > 0 ) $in[ $id ] = ( isset( $in[ $id ] ) ? $in[ $id ] : 0 ) + $q; else $out[ $id ] = ( isset( $out[ $id ] ) ? $out[ $id ] : 0 ) - $q;
		}
		$rows = array();
		foreach ( $items as $id => $it ) {
			$cur   = isset( $now[ $id ] ) ? $now[ $id ] : 0;
			$open  = $cur - ( isset( $afterFrom[ $id ] ) ? $afterFrom[ $id ] : 0 );
			$close = $cur - ( isset( $after[ $id ] ) ? $after[ $id ] : 0 );
			$i     = isset( $in[ $id ] ) ? $in[ $id ] : 0;
			$o     = isset( $out[ $id ] ) ? $out[ $id ] : 0;
			if ( ! $open && ! $i && ! $o && ! $close ) continue;
			$cost  = isset( $it->cost ) && $it->cost !== null && $it->cost !== '' ? (float) $it->cost : null;
			$rows[] = array( 'id' => $id, 'name' => $it->name, 'code' => $it->code, 'open' => $open, 'in' => $i, 'out' => $o, 'close' => $close, 'cost' => $cost, 'value' => $cost === null ? null : round( max( 0, $close ) * $cost, 2 ) );
		}
		return $rows;
	}

	function gk_stm_moves( $from, $to ) {
		global $wpdb;
		$mt = gk_stm_table(); $items = gk_st_items(); $out = array();
		$kinds = array( 'in' => 'Приход', 'out' => 'Продажба', 'return' => 'Върнато', 'adj' => 'Корекция', 'inv' => 'Инвентаризация', 'transfer' => 'Прехвърляне' );
		foreach ( (array) $wpdb->get_results( $wpdb->prepare( "SELECT * FROM $mt WHERE created >= %s AND created <= %s ORDER BY created ASC, id ASC", $from . ' 00:00:00', $to . ' 23:59:59' ) ) as $m ) {
			$out[] = array( 'date' => substr( $m->created, 0, 10 ), 'name' => isset( $items[ (int) $m->item_id ] ) ? $items[ (int) $m->item_id ]->name : '#' . $m->item_id, 'kind' => isset( $kinds[ $m->kind ] ) ? $kinds[ $m->kind ] : $m->kind, 'qty' => (int) $m->qty, 'ref' => $m->ref );
		}
		return $out;
	}
}

/* ---------- Таблица и колона „цена“ ---------- */
add_action( 'admin_init', function () {
	if ( ! function_exists( 'gk_st_ready' ) || ! gk_st_ready() || get_option( 'gk_stm_db' ) === GK_STM_VER ) return;
	global $wpdb;
	require_once ABSPATH . 'wp-admin/includes/upgrade.php';
	$mt = gk_stm_table();
	$cs = $wpdb->get_charset_collate();
	dbDelta( "CREATE TABLE $mt (
		id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
		item_id bigint(20) unsigned NOT NULL DEFAULT 0,
		qty int(11) NOT NULL DEFAULT 0,
		kind varchar(16) NOT NULL DEFAULT '',
		ref varchar(190) NOT NULL DEFAULT '',
		order_id bigint(20) unsigned NOT NULL DEFAULT 0,
		user_id bigint(20) unsigned NOT NULL DEFAULT 0,
		created datetime NOT NULL,
		PRIMARY KEY  (id),
		KEY item (item_id),
		KEY created (created)
	) $cs;" );
	$t = gk_st_table();
	if ( ! $wpdb->get_var( "SHOW COLUMNS FROM $t LIKE 'cost'" ) ) $wpdb->query( "ALTER TABLE $t ADD cost decimal(10,4) NULL DEFAULT NULL" );
	update_option( 'gk_stm_db', GK_STM_VER, false );
	update_option( 'gk_stm_last', gk_stm_current(), false );
	update_option( 'gk_stm_start', current_time( 'mysql' ), false );
	gk_stm_backfill();
} );

/** Минали продажби: изписаното по поръчките след началото на склада, по дата на поръчката. */
function gk_stm_backfill() {
	global $wpdb;
	if ( get_option( 'gk_stm_backfilled' ) || ! function_exists( 'wc_get_orders' ) ) return;
	$start = (int) get_option( 'gk_st_start' );
	$ids   = wc_get_orders( array( 'limit' => -1, 'return' => 'ids', 'status' => array( 'processing', 'on-hold', 'completed', 'gk-quick', 'gk-packed' ), 'date_created' => '>=' . max( 1, $start ) ) );
	foreach ( $ids as $oid ) {
		$o = wc_get_order( $oid );
		if ( ! $o ) continue;
		$map = (array) $o->get_meta( '_gk_stock_done' );
		$dt  = $o->get_date_created();
		foreach ( $map as $iid => $q ) {
			if ( ! (int) $iid || ! (int) $q ) continue;
			$wpdb->insert( gk_stm_table(), array( 'item_id' => (int) $iid, 'qty' => -abs( (int) $q ), 'kind' => 'out', 'ref' => 'Поръчка №' . $o->get_order_number() . ' (минала)', 'order_id' => (int) $oid, 'created' => $dt ? $dt->date( 'Y-m-d H:i:s' ) : current_time( 'mysql' ) ) );
		}
	}
	update_option( 'gk_stm_backfilled', 1, false );
}

/* ---------- Записване на движенията ---------- */
add_action( 'woocommerce_order_status_changed', function ( $id, $from, $to, $order ) {
	gk_stm_sync( 'order', 'Поръчка №' . ( $order ? $order->get_order_number() : $id ), $id );
}, 30, 4 );
add_action( 'shutdown', function () { gk_stm_sync( 'order', 'Поръчка (нова)' ); }, 6 );
add_action( 'admin_post_gk_st_save', function () {
	if ( ! current_user_can( 'manage_woocommerce' ) ) return;
	gk_stm_sync( 'adj', 'Преди записа' );
	$adds = array();
	foreach ( (array) ( isset( $_POST['it'] ) ? wp_unslash( $_POST['it'] ) : array() ) as $id => $r ) if ( ! empty( $r['add'] ) ) $adds[ (int) $id ] = (int) $r['add'];
	$GLOBALS['gk_stm_adds'] = $adds;
	add_action( 'shutdown', function () {
		if ( ! gk_stm_ready() ) return;
		global $wpdb;
		$last = (array) get_option( 'gk_stm_last' ); $now = gk_stm_current(); $adds = (array) $GLOBALS['gk_stm_adds'];
		foreach ( $now as $id => $q ) {
			$d = $q - ( isset( $last[ $id ] ) ? (int) $last[ $id ] : 0 );
			if ( ! $d ) continue;
			$a = isset( $adds[ $id ] ) ? $adds[ $id ] : 0;
			if ( $a ) $wpdb->insert( gk_stm_table(), array( 'item_id' => $id, 'qty' => $a, 'kind' => $a > 0 ? 'in' : 'transfer', 'ref' => $a > 0 ? 'Доставка (+ доставка)' : 'Изваждане (− в „+ доставка“)', 'created' => current_time( 'mysql' ), 'user_id' => get_current_user_id() ) );
			if ( $d - $a ) $wpdb->insert( gk_stm_table(), array( 'item_id' => $id, 'qty' => $d - $a, 'kind' => 'adj', 'ref' => 'Ръчна промяна на наличността', 'created' => current_time( 'mysql' ), 'user_id' => get_current_user_id() ) );
		}
		update_option( 'gk_stm_last', $now, false );
	}, 1 );
}, 1 );

/* ---------- Цени и инвентаризация ---------- */
add_action( 'admin_post_gk_stm_save', function () {
	if ( ! current_user_can( 'manage_woocommerce' ) ) wp_die( 'Нямате достъп.' );
	check_admin_referer( 'gk_stm_save' );
	global $wpdb;
	$t = gk_st_table();
	gk_stm_sync( 'order', 'Поръчки преди записа' );
	$date  = isset( $_POST['inv_date'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $_POST['inv_date'] ) ? $_POST['inv_date'] . ' 23:59:00' : current_time( 'mysql' );
	$items = gk_st_items();
	foreach ( (array) ( isset( $_POST['c'] ) ? wp_unslash( $_POST['c'] ) : array() ) as $id => $r ) {
		$id = (int) $id;
		if ( ! isset( $items[ $id ] ) ) continue;
		if ( isset( $r['cost'] ) ) {
			$v = trim( str_replace( array( ' ', ',' ), array( '', '.' ), $r['cost'] ) );
			$wpdb->update( $t, array( 'cost' => $v === '' ? null : (float) $v ), array( 'id' => $id ) );
		}
		if ( isset( $r['count'] ) && trim( $r['count'] ) !== '' ) {
			$counted = (int) $r['count'];
			$cur     = (int) $wpdb->get_var( $wpdb->prepare( "SELECT qty FROM $t WHERE id = %d", $id ) );
			if ( $counted !== $cur ) {
				$wpdb->update( $t, array( 'qty' => $counted, 'updated' => current_time( 'mysql' ) ), array( 'id' => $id ) );
				$wpdb->insert( gk_stm_table(), array( 'item_id' => $id, 'qty' => $counted - $cur, 'kind' => 'inv', 'ref' => 'Инвентаризация: преброени ' . $counted . ' (в системата ' . $cur . ')', 'created' => $date, 'user_id' => get_current_user_id() ) );
			}
		}
	}
	update_option( 'gk_stm_last', gk_stm_current(), false );
	wp_safe_redirect( admin_url( 'admin.php?page=gk-stock-report&saved=1&tab=' . ( isset( $_POST['tab'] ) ? sanitize_key( $_POST['tab'] ) : 'report' ) ) );
	exit;
} );

/* ---------- Страница: WooCommerce → Справка склад ---------- */
add_action( 'admin_menu', function () {
	add_submenu_page( 'woocommerce', 'Справка склад', 'Справка склад', 'manage_woocommerce', 'gk-stock-report', 'gk_stm_page' );
}, 62 );

function gk_stm_page() {
	if ( ! gk_stm_ready() ) { echo '<div class="wrap"><h1>Справка склад</h1><p>Таблицата се създава – презаредете страницата.</p></div>'; return; }
	gk_stm_sync( 'order', 'Поръчки' );
	$tab  = isset( $_GET['tab'] ) ? sanitize_key( $_GET['tab'] ) : 'report';
	$pm   = strtotime( 'first day of last month', current_time( 'timestamp' ) );
	$from = isset( $_GET['from'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $_GET['from'] ) ? $_GET['from'] : date( 'Y-m-01', $pm );
	$to   = isset( $_GET['to'] ) && preg_match( '/^\d{4}-\d{2}-\d{2}$/', $_GET['to'] ) ? $_GET['to'] : date( 'Y-m-t', $pm );
	$rows = gk_stm_report( $from, $to );
	$mv   = gk_stm_moves( $from, $to );
	$start = substr( (string) get_option( 'gk_stm_start' ), 0, 10 );
	$base = admin_url( 'admin.php?page=gk-stock-report' );
	$fmt  = function ( $d ) { return substr( $d, 8, 2 ) . '.' . substr( $d, 5, 2 ) . '.' . substr( $d, 0, 4 ); };
	echo '<div class="wrap"><h1>Справка склад – Gifts Kitty</h1>';
	if ( ! empty( $_GET['saved'] ) ) echo '<div class="notice notice-success"><p>Записано.</p></div>';
	echo '<h2 class="nav-tab-wrapper"><a class="nav-tab ' . ( $tab === 'report' ? 'nav-tab-active' : '' ) . '" href="' . esc_url( $base ) . '">Справка за счетоводството</a><a class="nav-tab ' . ( $tab === 'inv' ? 'nav-tab-active' : '' ) . '" href="' . esc_url( $base . '&tab=inv' ) . '">Инвентаризация и цени</a></h2>';
	if ( $tab === 'inv' ) {
		$items = gk_st_items();
		echo '<p>Попълнете <b>Преброено</b> само за артикулите, които сте преброили – наличността се сменя на преброеното и разликата се записва като „Инвентаризация“ към избраната дата. <b>Цена</b> е покупната цена без ДДС за 1 брой.</p>';
		echo '<p><button type="button" class="button" id="gkInvXlsx">Изтегли лист за преброяване (Excel)</button></p>';
		echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '"><input type="hidden" name="action" value="gk_stm_save"><input type="hidden" name="tab" value="inv">';
		wp_nonce_field( 'gk_stm_save' );
		echo '<p>Дата на преброяването: <input type="date" name="inv_date" value="' . esc_attr( current_time( 'Y-m-d' ) ) . '"> <button class="button button-primary">Запази</button></p>';
		echo '<table class="widefat striped" style="max-width:1000px"><thead><tr><th>Артикул</th><th>Код</th><th style="text-align:right">В системата</th><th style="text-align:right">Преброено</th><th style="text-align:right">Цена / бр. (€, без ДДС)</th></tr></thead><tbody>';
		foreach ( $items as $id => $it ) {
			$c = (int) $it->qty < 0 ? 'color:#b32d2e;font-weight:600' : '';
			echo '<tr><td>' . esc_html( $it->name ) . '</td><td>' . esc_html( $it->code ) . '</td><td style="text-align:right;' . $c . '">' . (int) $it->qty . '</td><td style="text-align:right"><input type="number" name="c[' . $id . '][count]" style="width:80px"></td><td style="text-align:right"><input type="text" inputmode="decimal" name="c[' . $id . '][cost]" value="' . esc_attr( $it->cost === null ? '' : rtrim( rtrim( number_format( (float) $it->cost, 4, '.', '' ), '0' ), '.' ) ) . '" style="width:90px"></td></tr>';
		}
		echo '</tbody></table><p><button class="button button-primary">Запази</button></p></form>';
		$inv = array();
		foreach ( $items as $it ) $inv[] = array( $it->name, $it->code, (int) $it->qty );
		echo '<script>window.gkInv=' . wp_json_encode( $inv ) . ';</script>';
	} else {
		echo '<form method="get" style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:12px 0"><input type="hidden" name="page" value="gk-stock-report">';
		echo '<label>Месец<br><input type="month" id="gkMonth" value="' . esc_attr( substr( $from, 0, 7 ) ) . '"></label>';
		echo '<label>или от<br><input type="date" name="from" id="gkFrom" value="' . esc_attr( $from ) . '"></label><label>до<br><input type="date" name="to" id="gkTo" value="' . esc_attr( $to ) . '"></label>';
		echo '<button class="button">Покажи</button> <button type="button" class="button button-primary" id="gkXlsx">Изтегли Excel (.xlsx)</button> <button type="button" class="button" onclick="window.print()">Печат / PDF</button></form>';
		echo '<p class="description">Всички цени и стойности са без ДДС. Движенията се записват от ' . esc_html( $fmt( $start ) ) . '; продажбите преди това са добавени от поръчките, а доставките преди това не са записвани – затова за минали месеци приходът може да липсва.</p>';
		echo '<table class="widefat striped"><thead><tr><th>Артикул</th><th style="text-align:right">Начална</th><th style="text-align:right">Приход</th><th style="text-align:right">Разход</th><th style="text-align:right">Крайна</th><th style="text-align:right">Цена</th><th style="text-align:right">Стойност</th></tr></thead><tbody>';
		$tot = 0; $noCost = 0;
		foreach ( $rows as $r ) {
			$tot += (float) $r['value'];
			if ( $r['cost'] === null && $r['close'] > 0 ) $noCost++;
			echo '<tr><td>' . esc_html( $r['name'] ) . '</td><td style="text-align:right">' . $r['open'] . '</td><td style="text-align:right">' . ( $r['in'] ? '+' . $r['in'] : '–' ) . '</td><td style="text-align:right">' . ( $r['out'] ? '−' . $r['out'] : '–' ) . '</td><td style="text-align:right;font-weight:600;' . ( $r['close'] < 0 ? 'color:#b32d2e' : '' ) . '">' . $r['close'] . '</td><td style="text-align:right">' . ( $r['cost'] === null ? '–' : number_format( $r['cost'], 2, ',', ' ' ) . ' €' ) . '</td><td style="text-align:right">' . ( $r['value'] === null ? '–' : number_format( $r['value'], 2, ',', ' ' ) . ' €' ) . '</td></tr>';
		}
		echo '</tbody><tfoot><tr><th colspan="6">Стойност на склада към ' . esc_html( $fmt( $to ) ) . ( $noCost ? ' (без ' . $noCost . ' артикула без цена)' : '' ) . '</th><th style="text-align:right">' . number_format( $tot, 2, ',', ' ' ) . ' €</th></tr></tfoot></table>';
		echo '<script>window.gkRep=' . wp_json_encode( array( 'from' => $from, 'to' => $to, 'rows' => $rows, 'moves' => $mv ) ) . ';</script>';
	}
	echo '<style>@media print{#adminmenumain,#wpadminbar,.nav-tab-wrapper,form,.notice,#wpfooter{display:none!important}#wpcontent{margin:0!important}}</style>';
	echo '<script>' . gk_stm_js() . '</script></div>';
}

function gk_stm_js() {
	return <<<'JS'
(function(){
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function zip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
for(const [name,text] of files){const nb=enc.encode(name),data=enc.encode(text);let crc=0xFFFFFFFF;for(const b of data)crc=CRC[(crc^b)&255]^(crc>>>8);crc=(crc^0xFFFFFFFF)>>>0;
const h=[...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0)];
parts.push(new Uint8Array([0x50,0x4b,3,4,...h]),nb,data);cen.push(new Uint8Array([0x50,0x4b,1,2,...u16(20),...h,...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);off+=30+nb.length+data.length;}
const cs=cen.reduce((a,p)=>a+p.length,0);return new Blob([...parts,...cen,new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(cs),...u32(off),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
function build(sheets){const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const col=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;};
const sx=sh=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+(sh.freeze?'<sheetViews><sheetView workbookViewId="0"><pane ySplit="'+(+sh.freeze.replace(/\D/g,'')-1)+'" topLeftCell="'+sh.freeze+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>':'')+'<cols>'+sh.widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+sh.rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((c,ci)=>{if(c===null||c===undefined||c==='')return'';const o=typeof c==='object'?c:{v:c};const ref=col(ci)+(ri+1);const s=o.s?' s="'+o.s+'"':'';if(o.f)return'<c r="'+ref+'"'+s+'><f>'+esc(o.f)+'</f>'+(typeof o.v==='number'?'<v>'+o.v+'</v>':'')+'</c>';if(typeof o.v==='number')return'<c r="'+ref+'"'+s+'><v>'+o.v+'</v></c>';return'<c r="'+ref+'"'+s+' t="inlineStr"><is><t xml:space="preserve">'+esc(o.v)+'</t></is></c>';}).join('')+'</row>').join('')+'</sheetData>'+(sh.merge?'<mergeCells count="'+sh.merge.length+'">'+sh.merge.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells>':'')+'</worksheet>';
const st='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0;\\-#,##0;&quot;–&quot;"/><numFmt numFmtId="165" formatCode="#,##0.00\\ &quot;€&quot;;\\-#,##0.00\\ &quot;€&quot;;&quot;–&quot;"/><numFmt numFmtId="166" formatCode="\\+#,##0;\\-#,##0;0"/></numFmts><fonts count="6"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font><font><i/><sz val="10"/><color rgb="FF555555"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF0000FF"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7A3B5C"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="13"><xf fontId="0"/><xf fontId="1" applyFont="1"/><xf fontId="2" applyFont="1"/><xf fontId="3" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf fontId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="0" borderId="1" numFmtId="164" applyBorder="1" applyNumberFormat="1"/><xf fontId="0" borderId="1" numFmtId="165" applyBorder="1" applyNumberFormat="1"/><xf fontId="4" applyFont="1"/><xf fontId="4" borderId="1" numFmtId="165" applyFont="1" applyBorder="1" applyNumberFormat="1"/><xf fontId="0" borderId="1" numFmtId="166" applyBorder="1" applyNumberFormat="1"/><xf fontId="5" borderId="1" numFmtId="164" applyFont="1" applyBorder="1" applyNumberFormat="1"/><xf fontId="5" borderId="1" numFmtId="165" applyFont="1" applyBorder="1" applyNumberFormat="1"/><xf fontId="0" fillId="3" borderId="1" applyFill="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
return zip([['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>'<sheet name="'+esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><calcPr fullCalcOnLoad="1"/></workbook>'],
['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
['xl/styles.xml',st],...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sx(s)])]);}
function dl(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}
const fd=s=>s.slice(8,10)+'.'+s.slice(5,7)+'.'+s.slice(0,4);
const M=['януари','февруари','март','април','май','юни','юли','август','септември','октомври','ноември','декември'];
const mEl=document.getElementById('gkMonth');
if(mEl)mEl.addEventListener('change',()=>{const [y,m]=mEl.value.split('-').map(Number);if(!y)return;const l=new Date(y,m,0).getDate();document.getElementById('gkFrom').value=mEl.value+'-01';document.getElementById('gkTo').value=mEl.value+'-'+String(l).padStart(2,'0');mEl.form.submit();});
const xb=document.getElementById('gkXlsx');
if(xb)xb.addEventListener('click',()=>{const R=window.gkRep,r0=5,last=r0+R.rows.length-1;
const body=R.rows.map((r,i)=>{const n=r0+i;return[{v:r.name,s:4},{v:r.code||'',s:4},{v:r.open,s:10},{v:r.in,s:10},{v:r.out,s:10},{f:'C'+n+'+D'+n+'-E'+n,v:r.close,s:5},{v:r.cost===null?'':r.cost,s:11},{f:'IF(G'+n+'="","",MAX(F'+n+',0)*G'+n+')',v:r.value===null?'':r.value,s:6}];});
const tot=R.rows.reduce((a,r)=>a+(r.value||0),0);
const s1={name:'Наличности',widths:[52,14,14,10,10,14,14,16],freeze:'A5',merge:['A1:H1','A2:H2'],rows:[[{v:'ГИФТС КИТИ – складова справка',s:1}],[{v:'Период: '+fd(R.from)+' – '+fd(R.to)+' · Всички цени и стойности са без ДДС',s:2}],[],
['Артикул','Код','Начална наличност '+fd(R.from),'Приход','Разход','Крайна наличност '+fd(R.to),'Цена / бр. (€, без ДДС)','Стойност (€, без ДДС)'].map(h=>({v:h,s:3})),...body,
[{v:'Общо стойност на склада към '+fd(R.to),s:7},'','','','','','',{f:R.rows.length?'SUM(H'+r0+':H'+last+')':'0',v:Math.round(tot*100)/100,s:8}],[],[{v:'Бележки:',s:7}],['• Сините числа са от склада в giftskitty.com (продажби по поръчки, доставки, инвентаризация); черните са формули.'],['• Отрицателна наличност = продадено повече, отколкото е заприходено – за проверка; в стойността се смята като 0.']]};
const s2={name:'Движения',widths:[12,44,16,12,60],freeze:'A2',rows:[['Дата','Артикул','Движение','Количество','Основание'].map(h=>({v:h,s:3})),...R.moves.map(m=>[{v:fd(m.date),s:4},{v:m.name,s:4},{v:m.kind,s:4},{v:m.qty,s:9},{v:m.ref||'',s:4}])]};
const mon=R.from.slice(0,7)===R.to.slice(0,7)&&R.from.endsWith('-01')?M[+R.from.slice(5,7)-1]+' '+R.from.slice(0,4):R.from+' – '+R.to;
dl(build([s1,s2]),'Склад Gifts Kitty '+mon+'.xlsx');});
const ib=document.getElementById('gkInvXlsx');
if(ib)ib.addEventListener('click',()=>{const d=new Date().toISOString().slice(0,10);const rows=window.gkInv.map((r,i)=>[{v:r[0],s:4},{v:r[1]||'',s:4},{v:r[2],s:5},{v:'',s:12},{f:'IF(D'+(i+5)+'="","",D'+(i+5)+'-C'+(i+5)+')',s:9}]);
dl(build([{name:'Преброяване',widths:[52,14,14,14,12],freeze:'A5',merge:['A1:E1','A2:E2'],rows:[[{v:'ГИФТС КИТИ – лист за инвентаризация',s:1}],[{v:'Дата: '+fd(d)+' · Попълнете жълтата колона „Преброено“',s:2}],[],['Артикул','Код','В системата','Преброено','Разлика'].map(h=>({v:h,s:3})),...rows]}]),'Инвентаризация Gifts Kitty '+d+'.xlsx');});
})();
JS;
}
